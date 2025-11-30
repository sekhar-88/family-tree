export class TreeStore {
  constructor() {
    this.people = this.loadFromStorage() || [];
    this.listeners = [];
  }

  subscribe(listener) {
    this.listeners.push(listener);
  }

  notify() {
    this.saveToStorage();
    this.listeners.forEach(l => l(this.people));
  }

  saveToStorage() {
    localStorage.setItem('familyTreeData', JSON.stringify(this.people));
  }

  loadFromStorage() {
    const data = localStorage.getItem('familyTreeData');
    return data ? JSON.parse(data) : null;
  }

  addPerson(person) {
    this.people.push({
      id: crypto.randomUUID(),
      name: person.name || 'New Person',
      birthDate: person.birthDate || '',
      photoUrl: person.photoUrl || '',
      gender: person.gender || 'male',
      parents: person.parents || [],
      children: person.children || [],
      partners: person.partners || [],
      ...person
    });
    this.notify();
  }

  updatePerson(id, data) {
    const index = this.people.findIndex(p => p.id === id);
    if (index !== -1) {
      this.people[index] = { ...this.people[index], ...data };
      this.notify();
    }
  }

  removePerson(id) {
    this.people = this.people.filter(p => p.id !== id);
    // Cleanup relationships
    this.people.forEach(p => {
      if (p.parents) p.parents = p.parents.filter(pid => pid !== id);
      if (p.children) p.children = p.children.filter(cid => cid !== id);
      if (p.partners) p.partners = p.partners.filter(pid => pid !== id);
    });
    this.notify();
  }

  getPerson(id) {
    return this.people.find(p => p.id === id);
  }

  importData(data) {
    this.people = data;
    this.notify();
  }

  exportData() {
    return JSON.stringify(this.people, null, 2);
  }
}

export const store = new TreeStore();
