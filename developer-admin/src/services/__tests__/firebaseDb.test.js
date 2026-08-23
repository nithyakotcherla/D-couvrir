import { describe, it, expect, beforeAll } from 'vitest';
import { 
  getAppSettings, saveAppSettings, 
  getSandboxConfig, saveSandboxConfig, 
  getProposalData, saveProposal, 
  getDiseases, saveDisease, deleteDisease, 
  getProteinDrugs, saveProteinDrug, deleteProteinDrug, 
  getAllProjects, updateProject, deleteProject, addProject 
} from '../firebaseDb';

describe('Firebase & Simulated Database CRUD Tests', () => {
  
  // 1. App Settings Sync Test
  describe('App Settings Settings', () => {
    it('should fetch and update system app settings', async () => {
      const original = await getAppSettings();
      expect(original).toBeDefined();
      expect(original.appName).toBeDefined();

      const tempName = 'Test-NTD-Portal-' + Date.now();
      const updated = await saveAppSettings({ ...original, appName: tempName });
      expect(updated.appName).toBe(tempName);

      // Restore
      await saveAppSettings(original);
      const restored = await getAppSettings();
      expect(restored.appName).toBe(original.appName);
    });
  });

  // 2. Sandbox Configurations Test
  describe('Sandbox Configurations Settings', () => {
    it('should read and write sandbox presets', async () => {
      const config = await getSandboxConfig();
      expect(config).toBeDefined();
      expect(config.presetCompounds).toBeInstanceOf(Array);
      expect(config.targetProteins).toBeInstanceOf(Array);

      const originalMatrix = config.initialMatrix;
      const updatedConfig = await saveSandboxConfig({ ...config, initialMatrix: [] });
      expect(updatedConfig.initialMatrix).toHaveLength(0);

      // Restore
      await saveSandboxConfig({ ...config, initialMatrix: originalMatrix });
    });
  });

  // 3. Project Proposal Dossier Test
  describe('Project Proposal Dossier', () => {
    it('should read and write proposal data', async () => {
      const proposal = await getProposalData();
      expect(proposal).toBeDefined();
      expect(proposal.title).toBeDefined();
      expect(proposal.members).toBeInstanceOf(Array);

      const originalTitle = proposal.title;
      const tempTitle = 'AI Target Screening Proposal Mock ' + Date.now();
      const updated = await saveProposal({ ...proposal, title: tempTitle });
      expect(updated.title).toBe(tempTitle);

      // Restore
      await saveProposal({ ...proposal, title: originalTitle });
    });
  });

  // 4. Disease Pathogen Profiles CRUD Test
  describe('Disease Pathogen CRUD Operations', () => {
    it('should create, modify, and delete a disease profile', async () => {
      const initialDiseases = await getDiseases();
      const initialCount = Object.keys(initialDiseases).length;

      const mockId = 'mock_disease_test_' + Date.now();
      const mockData = {
        name: 'Mock Pathogen Infection',
        scientificName: 'Mockus Pathogenicus',
        pathogen: 'Mock Protozoan',
        vector: 'None',
        transmission: 'Direct contact',
        globalImpact: 'None',
        topDrug: { name: 'Water' },
        svgMarkup: '<svg></svg>',
        targets: [],
        history: []
      };

      // Create
      const created = await saveDisease(mockId, mockData);
      expect(created.id).toBe(mockId);
      expect(created.name).toBe(mockData.name);

      const afterCreate = await getDiseases();
      expect(Object.keys(afterCreate)).toHaveLength(initialCount + 1);
      expect(afterCreate[mockId]).toBeDefined();

      // Update
      const updatedData = { ...created, name: 'Updated Pathogen Infection' };
      const updated = await saveDisease(mockId, updatedData);
      expect(updated.name).toBe('Updated Pathogen Infection');

      // Delete
      await deleteDisease(mockId);
      const afterDelete = await getDiseases();
      expect(Object.keys(afterDelete)).toHaveLength(initialCount);
      expect(afterDelete[mockId]).toBeUndefined();
    });
  });

  // 5. Biologics & Recombinant Proteins CRUD Test
  describe('Biologic Drugs CRUD Operations', () => {
    it('should perform CRUD on biologic drugs', async () => {
      const initialBiologics = await getProteinDrugs();
      const initialCount = initialBiologics.length;

      const mockDrug = {
        name: 'Mock biologic antibody',
        class: 'Monoclonal IgG4',
        disease: 'Systemic inflammation',
        targetProtein: 'IL-6 Receptor',
        description: 'Test antibody description',
        source: 'Lab database reference'
      };

      // Create
      const created = await saveProteinDrug(null, mockDrug);
      expect(created.id).toBeDefined();
      expect(created.name).toBe(mockDrug.name);

      const afterCreate = await getProteinDrugs();
      expect(afterCreate).toHaveLength(initialCount + 1);

      // Update
      const updatedDrug = { ...created, name: 'Updated biologic antibody' };
      const updated = await saveProteinDrug(created.id, updatedDrug);
      expect(updated.name).toBe('Updated biologic antibody');

      // Delete
      await deleteProteinDrug(created.id);
      const afterDelete = await getProteinDrugs();
      expect(afterDelete).toHaveLength(initialCount);
    });
  });

  // 6. Screening Projects & Models CRUD Test
  describe('Screening Models CRUD Operations', () => {
    it('should create, modify, and delete screening projects', async () => {
      const initialProjects = await getAllProjects();
      const initialCount = initialProjects.length;

      const mockProject = {
        name: 'Mock GNN AlphaFold run',
        disease: 'Chagas disease',
        uniprotId: 'P00000',
        description: 'GNN molecular selectivity test run',
        plddtThreshold: 75,
        status: 'Completed',
        avgPlddt: 88.5,
        pocketsFound: [],
        candidates: []
      };

      // Create (uses admin uid as userId)
      const created = await addProject('admin-uid', mockProject);
      expect(created.id).toBeDefined();
      expect(created.name).toBe(mockProject.name);

      const afterCreate = await getAllProjects();
      expect(afterCreate).toHaveLength(initialCount + 1);

      // Update
      const updatedProject = { ...created, name: 'Updated GNN AlphaFold run' };
      const updated = await updateProject(created.id, updatedProject);
      expect(updated.name).toBe('Updated GNN AlphaFold run');

      // Delete
      await deleteProject(created.id);
      const afterDelete = await getAllProjects();
      expect(afterDelete).toHaveLength(initialCount);
    });
  });

});
