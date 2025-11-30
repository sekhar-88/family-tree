import { store } from './tree.js';

export function setupUI() {
    const modal = document.getElementById('person-modal');
    const form = document.getElementById('person-form');
    const closeBtn = document.querySelector('.close');
    const addRootBtn = document.getElementById('add-root');
    const exportBtn = document.getElementById('export-btn');
    const importBtn = document.getElementById('import-btn');
    const importInput = document.getElementById('import-input');

    let currentEditId = null;
    let parentIdToAdd = null;
    let partnerIdToAdd = null;
    let childIdForNewParent = null;

    const deleteModal = document.getElementById('delete-modal');
    const confirmDeleteBtn = document.getElementById('confirm-delete');
    const cancelDeleteBtn = document.getElementById('cancel-delete');
    let deleteId = null;

    function openModal(person = {}) {
        modal.style.display = 'block';
        form.name.value = person.name || '';
        form.birthDate.value = person.birthDate || '';
        form.photoUrl.value = person.photoUrl || '';
        form.gender.value = person.gender || 'male';
        currentEditId = person.id || null;

        // Auto-focus name field
        setTimeout(() => form.name.focus(), 100);
    }

    function closeModal() {
        modal.style.display = 'none';
        deleteModal.style.display = 'none';
        currentEditId = null;
        parentIdToAdd = null;
        partnerIdToAdd = null;
        childIdForNewParent = null;
        deleteId = null;
        form.reset();
    }

    closeBtn.onclick = closeModal;
    window.onclick = (e) => {
        if (e.target == modal) closeModal();
        if (e.target == deleteModal) closeModal();
    };

    cancelDeleteBtn.onclick = closeModal;

    confirmDeleteBtn.onclick = () => {
        if (deleteId) {
            store.removePerson(deleteId);
            closeModal();
        }
    };

    form.onsubmit = (e) => {
        e.preventDefault();
        const data = {
            name: form.name.value,
            birthDate: form.birthDate.value,
            photoUrl: form.photoUrl.value,
            gender: form.gender.value
        };

        if (currentEditId) {
            store.updatePerson(currentEditId, data);
        } else {
            const newPerson = { ...data };
            if (parentIdToAdd) newPerson.parents = [parentIdToAdd];

            store.addPerson(newPerson);
            const all = store.people;
            const added = all[all.length - 1];

            // If adding a child
            if (parentIdToAdd) {
                const parent = store.getPerson(parentIdToAdd);
                store.updatePerson(parentIdToAdd, { children: [...parent.children, added.id] });
            }

            // If adding a partner
            if (partnerIdToAdd) {
                const partner = store.getPerson(partnerIdToAdd);
                store.updatePerson(partnerIdToAdd, { partners: [...partner.partners, added.id] });
                store.updatePerson(added.id, { partners: [partnerIdToAdd] });
            }

            // If adding a parent (new case)
            if (childIdForNewParent) {
                const child = store.getPerson(childIdForNewParent);
                store.updatePerson(childIdForNewParent, { parents: [...child.parents, added.id] });
                store.updatePerson(added.id, { children: [child.id] }); // Parent also knows child
                childIdForNewParent = null;
            }
        }
        closeModal();
    };

    addRootBtn.onclick = () => openModal();

    exportBtn.onclick = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(store.exportData());
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "family_tree.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    importBtn.onclick = () => importInput.click();

    importInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                store.importData(data);
            } catch (err) {
                alert('Invalid JSON file');
            }
        };
        reader.readAsText(file);
    };

    // Custom events from Renderer
    window.addEventListener('edit-person', (e) => {
        const person = store.getPerson(e.detail);
        openModal(person);
    });

    window.addEventListener('add-child', (e) => {
        parentIdToAdd = e.detail;
        openModal();
    });

    window.addEventListener('add-partner', (e) => {
        partnerIdToAdd = e.detail;
        openModal();
    });

    window.addEventListener('add-parent', (e) => {
        childIdForNewParent = e.detail;
        openModal();
    });

    window.addEventListener('delete-person', (e) => {
        deleteId = e.detail;
        deleteModal.style.display = 'block';
    });
}
