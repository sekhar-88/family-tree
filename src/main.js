import './style.css'
import { store } from './tree.js';
import { TreeRenderer } from './renderer.js';
import { setupUI } from './ui.js';

document.querySelector('#app').innerHTML = `
  <div class="app-container">
    <header>
      <h1>🌳 Family Tree Maker</h1>
      <div class="toolbar">
        <button id="add-root" class="btn primary">Add Member</button>
        <button id="export-btn" class="btn secondary">Export JSON</button>
        <button id="import-btn" class="btn secondary">Import JSON</button>
        <input type="file" id="import-input" style="display: none" accept=".json">
      </div>
    </header>
    
    <main id="tree-container">
      <!-- Tree will be rendered here -->
    </main>
    
    <div id="person-modal" class="modal">
      <div class="modal-content">
        <span class="close">&times;</span>
        <h2>Person Details</h2>
        <form id="person-form">
          <div class="form-group">
            <label>Name</label>
            <input type="text" name="name" required>
          </div>
          <div class="form-group">
            <label>Birth Date</label>
            <input type="date" name="birthDate">
          </div>
          <div class="form-group">
            <label>Gender</label>
            <div class="radio-group">
              <label><input type="radio" name="gender" value="male" checked> Male</label>
              <label><input type="radio" name="gender" value="female"> Female</label>
            </div>
          </div>
          <div class="form-group">
            <label>Photo URL</label>
            <input type="url" name="photoUrl" placeholder="https://example.com/photo.jpg">
          </div>
          <button type="submit" class="btn primary">Save</button>
        </form>
      </div>
    </div>

    <div id="delete-modal" class="modal">
      <div class="modal-content">
        <h2>Confirm Delete</h2>
        <p>Are you sure you want to delete this member? This action cannot be undone.</p>
        <div class="modal-actions">
          <button id="cancel-delete" class="btn secondary">Cancel</button>
          <button id="confirm-delete" class="btn primary" style="background: #ff7675;">Delete</button>
        </div>
      </div>
    </div>
  </div>
`

const renderer = new TreeRenderer('tree-container');

store.subscribe((people) => {
  renderer.render(people);
});

setupUI();

// Initial render
renderer.render(store.people);
