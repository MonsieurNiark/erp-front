<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { api } from './api';

const activeView = ref('projects');
const loading = ref(false);
const error = ref('');
const projects = ref([]);
const materials = ref([]);
const services = ref([]);
const selectedProjectId = ref(null);
const selectedProject = ref(null);
const quotation = ref(null);
const activeDialog = ref(null);

const projectForm = reactive({
  id: null,
  name: '',
  clientName: '',
  status: 'DRAFT'
});

const materialForm = reactive(emptyMaterial());
const serviceForm = reactive(emptyService());
const lineForm = reactive(emptyLine());
const subLineForm = reactive(emptySubLine());

const selectedProjectSummary = computed(() => {
  return projects.value.find((project) => project.id === selectedProjectId.value);
});

const catalogOptions = computed(() => [
  ...materials.value.map((item) => ({
    type: 'MATERIAL',
    catalogItemId: item.id,
    label: item.name,
    unit: item.unit,
    unitCostExcludingTax: item.unitCostExcludingTax,
    taxRate: item.taxRate
  })),
  ...services.value.map((item) => ({
    type: 'SERVICE',
    catalogItemId: item.id,
    label: item.name,
    unit: item.unit,
    unitCostExcludingTax: item.unitCostExcludingTax,
    taxRate: item.taxRate
  }))
]);

onMounted(refreshAll);

async function refreshAll() {
  await run(async () => {
    const [projectList, materialList, serviceList] = await Promise.all([
      api.listProjects(),
      api.listMaterials(),
      api.listServices()
    ]);
    projects.value = projectList;
    materials.value = materialList;
    services.value = serviceList;

    if (selectedProjectId.value) {
      await loadProject(selectedProjectId.value);
    }
  });
}

async function run(action) {
  loading.value = true;
  error.value = '';
  try {
    await action();
  } catch (err) {
    error.value = err.message || 'Une erreur est survenue.';
  } finally {
    loading.value = false;
  }
}

async function selectProject(projectId) {
  selectedProjectId.value = projectId;
  activeView.value = 'quotation';
  await loadProject(projectId);
}

async function loadProject(projectId) {
  const [project, calculatedQuotation] = await Promise.all([
    api.getProject(projectId),
    api.getQuotation(projectId)
  ]);
  selectedProject.value = project;
  quotation.value = calculatedQuotation;
}

async function saveProject() {
  await run(async () => {
    await api.saveProject({ ...projectForm });
    resetProjectForm();
    await refreshAll();
    activeView.value = 'projects';
  });
}

async function removeProject(projectId) {
  await run(async () => {
    await api.deleteProject(projectId);
    if (selectedProjectId.value === projectId) {
      selectedProjectId.value = null;
      selectedProject.value = null;
      quotation.value = null;
    }
    await refreshAll();
  });
}

function editProject(project) {
  Object.assign(projectForm, {
    id: project.id,
    name: project.name,
    clientName: project.clientName || '',
    status: project.status
  });
}

function resetProjectForm() {
  Object.assign(projectForm, { id: null, name: '', clientName: '', status: 'DRAFT' });
}

async function saveMaterial() {
  await run(async () => {
    await api.saveMaterial({ ...materialForm });
    Object.assign(materialForm, emptyMaterial());
    await refreshAll();
  });
}

async function saveService() {
  await run(async () => {
    await api.saveService({ ...serviceForm });
    Object.assign(serviceForm, emptyService());
    await refreshAll();
  });
}

async function removeMaterial(id) {
  await run(async () => {
    await api.deleteMaterial(id);
    await refreshAll();
  });
}

async function removeService(id) {
  await run(async () => {
    await api.deleteService(id);
    await refreshAll();
  });
}

function editMaterial(material) {
  Object.assign(materialForm, material);
}

function editService(service) {
  Object.assign(serviceForm, service);
}

async function saveLine() {
  if (!selectedProjectId.value) {
    return;
  }

  await run(async () => {
    if (lineForm.id) {
      await api.updateLine(selectedProjectId.value, { ...lineForm });
    } else {
      await api.addLine(selectedProjectId.value, { ...lineForm });
    }
    Object.assign(lineForm, emptyLine());
    activeDialog.value = null;
    await loadProject(selectedProjectId.value);
    await refreshAll();
  });
}

function openLineDialog(line = null) {
  if (line) {
    Object.assign(lineForm, {
      id: line.id,
      label: line.label,
      description: line.description || '',
      quantity: line.quantity
    });
  } else {
    Object.assign(lineForm, emptyLine());
  }
  activeDialog.value = 'line';
}

function editLine(line) {
  openLineDialog(line);
}

function openSubLineDialog(line, subLine = null) {
  if (!line?.id) {
    return;
  }

  if (subLine) {
    Object.assign(subLineForm, {
      lineId: line.id,
      id: subLine.id,
      type: subLine.type,
      catalogItemId: subLine.catalogItemId,
      label: subLine.label,
      unit: subLine.unit,
      quantity: subLine.quantity,
      unitCostExcludingTax: subLine.unitCostExcludingTax,
      taxRate: subLine.taxRate
    });
  } else {
    Object.assign(subLineForm, emptySubLine(), { lineId: line.id });
  }
  activeDialog.value = 'subLine';
}

function closeDialog() {
  activeDialog.value = null;
  Object.assign(lineForm, emptyLine());
  Object.assign(subLineForm, emptySubLine());
}

function selectLine(line) {
  Object.assign(lineForm, {
    id: line.id,
    label: line.label,
    description: line.description || '',
    quantity: line.quantity
  });
}

function startSubLineForLine(line) {
  openSubLineDialog(line);
}

async function removeLine(lineId) {
  await run(async () => {
    await api.deleteLine(selectedProjectId.value, lineId);
    await loadProject(selectedProjectId.value);
    await refreshAll();
  });
}

function applyCatalogSelection(event) {
  const selected = catalogOptions.value.find((item) => `${item.type}:${item.catalogItemId}` === event.target.value);
  if (!selected) {
    Object.assign(subLineForm, emptySubLine(), { lineId: subLineForm.lineId, type: subLineForm.type });
    return;
  }
  Object.assign(subLineForm, selected);
}

async function saveSubLine() {
  if (!selectedProjectId.value || !subLineForm.lineId) {
    return;
  }

  await run(async () => {
    const payload = {
      type: subLineForm.type,
      catalogItemId: subLineForm.catalogItemId,
      label: subLineForm.label,
      unit: subLineForm.unit,
      quantity: subLineForm.quantity,
      unitCostExcludingTax: subLineForm.unitCostExcludingTax,
      taxRate: subLineForm.taxRate
    };
    if (subLineForm.id) {
      await api.updateSubLine(selectedProjectId.value, subLineForm.lineId, { ...payload, id: subLineForm.id });
    } else {
      await api.addSubLine(selectedProjectId.value, subLineForm.lineId, payload);
    }
    Object.assign(subLineForm, emptySubLine());
    activeDialog.value = null;
    await loadProject(selectedProjectId.value);
    await refreshAll();
  });
}

function editSubLine(lineId, subLine) {
  const line = (selectedProject.value?.lines || []).find((item) => item.id === lineId) || { id: lineId };
  openSubLineDialog(line, subLine);
}

async function removeSubLine(lineId, subLineId) {
  await run(async () => {
    await api.deleteSubLine(selectedProjectId.value, lineId, subLineId);
    await loadProject(selectedProjectId.value);
    await refreshAll();
  });
}

function money(value) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(value || 0));
}

function statusLabel(status) {
  return {
    DRAFT: 'Brouillon',
    IN_PROGRESS: 'En cours',
    QUOTED: 'Devis emis',
    ACCEPTED: 'Accepte',
    ARCHIVED: 'Archive'
  }[status] || status;
}

function typeLabel(type) {
  return {
    MATERIAL: 'Materiau',
    SERVICE: 'Service',
    ADDITIONAL: 'Additionnel'
  }[type] || type;
}

function emptyMaterial() {
  return {
    id: null,
    name: '',
    reference: '',
    unit: 'piece',
    unitCostExcludingTax: 0,
    taxRate: 20,
    stockManaged: false,
    stockQuantity: 0
  };
}

function emptyService() {
  return {
    id: null,
    name: '',
    provider: '',
    unit: 'heure',
    unitCostExcludingTax: 0,
    taxRate: 20
  };
}

function emptyLine() {
  return {
    id: null,
    label: '',
    description: '',
    quantity: 1
  };
}

function emptySubLine() {
  return {
    lineId: '',
    id: null,
    type: 'MATERIAL',
    catalogItemId: null,
    label: '',
    unit: 'piece',
    quantity: 1,
    unitCostExcludingTax: 0,
    taxRate: 20
  };
}
</script>

<template>
  <main class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">E</span>
        <div>
          <strong>ERP Artisan</strong>
          <small>Chiffrage & devis</small>
        </div>
      </div>

      <nav class="nav">
        <button :class="{ active: activeView === 'projects' }" @click="activeView = 'projects'">Dossiers</button>
        <button :class="{ active: activeView === 'catalog' }" @click="activeView = 'catalog'">Catalogue</button>
      </nav>
    </aside>

    <section class="content">
      <header class="topbar">
        <div>
          <p class="eyebrow">Atelier</p>
          <h1>{{ activeView === 'projects' ? 'Dossiers de chiffrage' : activeView === 'catalog' ? 'Materiaux et services' : 'Document de chiffrage' }}</h1>
        </div>
        <span class="status-pill" :class="{ busy: loading }">{{ loading ? 'Synchronisation' : 'Pret' }}</span>
      </header>

      <p v-if="error" class="error">{{ error }}</p>

      <section v-if="activeView === 'projects'" class="layout-grid">
        <form class="panel" @submit.prevent="saveProject">
          <h2>{{ projectForm.id ? 'Modifier le dossier' : 'Nouveau dossier' }}</h2>
          <label>Nom du projet<input v-model="projectForm.name" required /></label>
          <label>Client / maitrise d'oeuvre<input v-model="projectForm.clientName" /></label>
          <label>Statut
            <select v-model="projectForm.status">
              <option value="DRAFT">Brouillon</option>
              <option value="IN_PROGRESS">En cours</option>
              <option value="QUOTED">Devis emis</option>
              <option value="ACCEPTED">Accepte</option>
              <option value="ARCHIVED">Archive</option>
            </select>
          </label>
          <div class="actions">
            <button type="submit">{{ projectForm.id ? 'Enregistrer' : 'Creer' }}</button>
            <button type="button" class="secondary" @click="resetProjectForm">Annuler</button>
          </div>
        </form>

        <div class="panel wide">
          <h2>Dossiers</h2>
          <div class="table">
            <div class="table-row table-head">
              <span>Projet</span>
              <span>Statut</span>
              <span>Total TTC</span>
              <span></span>
            </div>
            <div v-for="project in projects" :key="project.id" class="table-row">
              <span>
                <strong>{{ project.name }}</strong>
                <small>{{ project.clientName || 'Sans client' }}</small>
              </span>
              <span>{{ statusLabel(project.status) }}</span>
              <span>{{ money(project.totalIncludingTax) }}</span>
              <span class="row-actions">
                <button type="button" class="small" @click="selectProject(project.id)">Ouvrir</button>
                <button type="button" class="ghost" @click="editProject(project)">Modifier</button>
                <button type="button" class="danger" @click="removeProject(project.id)">Supprimer</button>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section v-if="activeView === 'catalog'" class="stack">
        <div class="layout-grid">
          <form class="panel" @submit.prevent="saveMaterial">
            <h2>{{ materialForm.id ? 'Modifier un materiau' : 'Ajouter un materiau' }}</h2>
            <label>Nom<input v-model="materialForm.name" required /></label>
            <label>Reference<input v-model="materialForm.reference" /></label>
            <label>Unite<input v-model="materialForm.unit" required /></label>
            <label>Cout unitaire HT<input v-model.number="materialForm.unitCostExcludingTax" type="number" min="0" step="0.01" /></label>
            <label>TVA %<input v-model.number="materialForm.taxRate" type="number" min="0" step="0.01" /></label>
            <label class="check"><input v-model="materialForm.stockManaged" type="checkbox" /> Gestion de stock</label>
            <label>Stock<input v-model.number="materialForm.stockQuantity" type="number" min="0" step="0.01" /></label>
            <button type="submit">Enregistrer le materiau</button>
          </form>

          <form class="panel" @submit.prevent="saveService">
            <h2>{{ serviceForm.id ? 'Modifier un service' : 'Ajouter un service' }}</h2>
            <label>Nom<input v-model="serviceForm.name" required /></label>
            <label>Prestataire<input v-model="serviceForm.provider" /></label>
            <label>Unite<input v-model="serviceForm.unit" required /></label>
            <label>Cout unitaire HT<input v-model.number="serviceForm.unitCostExcludingTax" type="number" min="0" step="0.01" /></label>
            <label>TVA %<input v-model.number="serviceForm.taxRate" type="number" min="0" step="0.01" /></label>
            <button type="submit">Enregistrer le service</button>
          </form>
        </div>

        <div class="layout-grid">
          <div class="panel">
            <h2>Materiaux</h2>
            <div v-for="material in materials" :key="material.id" class="list-item">
              <span><strong>{{ material.name }}</strong><small>{{ material.unit }} - {{ money(material.unitCostExcludingTax) }} HT</small></span>
              <span class="row-actions"><button class="ghost" @click="editMaterial(material)">Modifier</button><button class="danger" @click="removeMaterial(material.id)">Supprimer</button></span>
            </div>
          </div>
          <div class="panel">
            <h2>Services</h2>
            <div v-for="service in services" :key="service.id" class="list-item">
              <span><strong>{{ service.name }}</strong><small>{{ service.provider || 'Interne' }} - {{ money(service.unitCostExcludingTax) }} HT</small></span>
              <span class="row-actions"><button class="ghost" @click="editService(service)">Modifier</button><button class="danger" @click="removeService(service.id)">Supprimer</button></span>
            </div>
          </div>
        </div>
      </section>

      <section v-if="activeView === 'quotation'" class="stack">
        <div v-if="!selectedProjectId" class="empty-state">
          <h2>Aucun dossier selectionne</h2>
          <button @click="activeView = 'projects'">Choisir un dossier</button>
        </div>

        <template v-else>
          <div class="summary-band">
            <div>
              <p class="eyebrow">{{ selectedProjectSummary?.clientName || 'Sans client' }}</p>
              <h2>{{ selectedProjectSummary?.name }}</h2>
            </div>
            <div class="totals">
              <span><small>HT</small>{{ money(quotation?.totalExcludingTax) }}</span>
              <span><small>TVA</small>{{ money(quotation?.totalTax) }}</span>
              <span><small>TTC</small>{{ money(quotation?.totalIncludingTax) }}</span>
            </div>
          </div>

          <div class="quotation-workspace">
            <div class="panel quotation-list">
              <div class="panel-heading">
                <h2>Lignes du document</h2>
                <button
                  type="button"
                  class="icon-button"
                  aria-label="Ajouter une ligne"
                  title="Ajouter une ligne"
                  @click="openLineDialog()"
                >
                  +
                </button>
              </div>
              <article
                v-for="line in quotation?.lines || []"
                :key="line.id"
                class="quote-line"
                :class="{ selected: lineForm.id === line.id }"
                @click="openLineDialog(line)"
              >
                <header>
                  <button
                    type="button"
                    class="icon-button"
                    :aria-label="`Ajouter une sous-ligne a ${line.label}`"
                    title="Ajouter une sous-ligne"
                    @click.stop="startSubLineForLine(line)"
                  >
                    +
                  </button>
                  <div>
                    <h3>{{ line.label }}</h3>
                    <p>{{ line.description }}</p>
                  </div>
                  <div class="line-total">
                    <strong>{{ money(line.totalIncludingTax) }}</strong>
                    <small>{{ line.quantity }} unite(s)</small>
                  </div>
                  <div class="row-actions">
                    <button class="ghost" @click.stop="openLineDialog(line)">Modifier</button>
                    <button class="danger" @click.stop="removeLine(line.id)">Supprimer</button>
                  </div>
                </header>
                <div class="table compact">
                  <div class="table-row table-head">
                    <span>Type</span><span>Libelle</span><span>Qte</span><span>PU HT</span><span>Total TTC</span><span></span>
                  </div>
                  <div
                    v-for="subLine in line.subLines"
                    :key="subLine.id"
                    class="table-row clickable-row"
                    :class="{ selected: subLineForm.id === subLine.id }"
                    @click.stop="openSubLineDialog(line, subLine)"
                  >
                    <span>{{ typeLabel(subLine.type) }}</span>
                    <span>{{ subLine.label }}</span>
                    <span>{{ subLine.quantity }} {{ subLine.unit }}</span>
                    <span>{{ money(subLine.unitCostExcludingTax) }}</span>
                    <span>{{ money(subLine.totalIncludingTax) }}</span>
                    <span class="row-actions">
                      <button class="ghost" @click.stop="openSubLineDialog(line, subLine)">Modifier</button>
                      <button class="danger" @click.stop="removeSubLine(line.id, subLine.id)">Supprimer</button>
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </template>
      </section>

      <div v-if="activeDialog" class="modal-backdrop" @click.self="closeDialog">
        <form v-if="activeDialog === 'line'" class="modal-panel" @submit.prevent="saveLine">
          <header>
            <h2>{{ lineForm.id ? 'Modifier une ligne' : 'Ajouter une ligne' }}</h2>
            <button type="button" class="ghost icon-close" aria-label="Fermer" title="Fermer" @click="closeDialog">x</button>
          </header>
          <label>Piece / ouvrage<input v-model="lineForm.label" required /></label>
          <label>Description<textarea v-model="lineForm.description"></textarea></label>
          <label>Quantite<input v-model.number="lineForm.quantity" type="number" min="0" step="0.01" /></label>
          <div class="actions">
            <button type="button" class="secondary" @click="closeDialog">Annuler</button>
            <button type="submit">Enregistrer</button>
          </div>
        </form>

        <form v-if="activeDialog === 'subLine'" class="modal-panel" @submit.prevent="saveSubLine">
          <header>
            <h2>{{ subLineForm.id ? 'Modifier une sous-ligne' : 'Ajouter une sous-ligne' }}</h2>
            <button type="button" class="ghost icon-close" aria-label="Fermer" title="Fermer" @click="closeDialog">x</button>
          </header>
          <label>Depuis le catalogue
            <select @change="applyCatalogSelection">
              <option value="">Saisie libre</option>
              <option v-for="item in catalogOptions" :key="`${item.type}:${item.catalogItemId}`" :value="`${item.type}:${item.catalogItemId}`">
                {{ typeLabel(item.type) }} - {{ item.label }}
              </option>
            </select>
          </label>
          <label>Type
            <select v-model="subLineForm.type">
              <option value="MATERIAL">Materiau</option>
              <option value="SERVICE">Service</option>
              <option value="ADDITIONAL">Additionnel</option>
            </select>
          </label>
          <label>Libelle<input v-model="subLineForm.label" required /></label>
          <label>Unite<input v-model="subLineForm.unit" required /></label>
          <label>Quantite<input v-model.number="subLineForm.quantity" type="number" min="0" step="0.01" /></label>
          <label>Cout unitaire HT<input v-model.number="subLineForm.unitCostExcludingTax" type="number" min="0" step="0.01" /></label>
          <label>TVA %<input v-model.number="subLineForm.taxRate" type="number" min="0" step="0.01" /></label>
          <div class="actions">
            <button type="button" class="secondary" @click="closeDialog">Annuler</button>
            <button type="submit">Enregistrer</button>
          </div>
        </form>
      </div>
    </section>
  </main>
</template>
