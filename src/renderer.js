import { store } from './tree.js';

export class TreeRenderer {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scale = 1;
        this.panning = false;
        this.pointX = 0;
        this.pointY = 0;
        this.start = { x: 0, y: 0 };

        this.setupPanZoom();
    }

    render(people) {
        this.container.innerHTML = '';

        const treeContainer = document.createElement('div');
        treeContainer.className = 'tree-content';

        // Create SVG layer
        const svgLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svgLayer.classList.add('tree-svg-layer');
        treeContainer.appendChild(svgLayer);

        const generations = this.organizeByGeneration(people);

        // Render Nodes first to get their positions
        generations.forEach((gen, genIndex) => {
            const row = document.createElement('div');
            row.className = 'generation-row';
            row.dataset.gen = genIndex;

            gen.forEach(person => {
                const node = this.createNode(person);
                row.appendChild(node);
            });

            treeContainer.appendChild(row);
        });

        this.container.appendChild(treeContainer);

        // Wait for layout to settle then draw lines
        // We use a slight delay to ensure DOM is painted and positions are correct
        setTimeout(() => {
            this.drawConnections(people, svgLayer, treeContainer);
        }, 50);
    }

    drawConnections(people, svg, container) {
        // Clear existing
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }

        // Resize SVG to match container content
        svg.setAttribute('width', container.scrollWidth);
        svg.setAttribute('height', container.scrollHeight);

        const getNodeCenter = (id) => {
            const el = container.querySelector(`.tree-node[data-id="${id}"]`);
            if (!el) return null;

            // Calculate center relative to the tree-content container
            // We assume the tree-content is the offsetParent for the rows
            const row = el.parentElement;
            const x = el.offsetLeft + el.offsetWidth / 2 + row.offsetLeft;
            const y = el.offsetTop + el.offsetHeight / 2 + row.offsetTop;

            return {
                x, y,
                top: { x, y: row.offsetTop + el.offsetTop },
                bottom: { x, y: row.offsetTop + el.offsetTop + el.offsetHeight },
                left: { x: row.offsetLeft + el.offsetLeft, y },
                right: { x: row.offsetLeft + el.offsetLeft + el.offsetWidth, y }
            };
        };

        const drawLine = (x1, y1, x2, y2, color = '#ccc', width = 2) => {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            const midY = (y1 + y2) / 2;
            const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

            path.setAttribute("d", d);
            path.setAttribute("stroke", color);
            path.setAttribute("stroke-width", width);
            path.setAttribute("fill", "none");
            svg.appendChild(path);
        };

        const drawPartnerLine = (x1, y1, x2, y2) => {
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            // Straight line for partners
            const d = `M ${x1} ${y1} L ${x2} ${y2}`;
            path.setAttribute("d", d);
            path.setAttribute("stroke", "#ff4081");
            path.setAttribute("stroke-width", "2");
            path.setAttribute("stroke-dasharray", "5,5");
            svg.appendChild(path);
        }

        people.forEach(person => {
            const pPos = getNodeCenter(person.id);
            if (!pPos) return;

            // Draw to children
            person.children.forEach(childId => {
                const cPos = getNodeCenter(childId);
                if (cPos) {
                    drawLine(pPos.bottom.x, pPos.bottom.y, cPos.top.x, cPos.top.y);
                }
            });

            // Draw to partners
            person.partners.forEach(partnerId => {
                if (person.id < partnerId) {
                    const partPos = getNodeCenter(partnerId);
                    if (partPos) {
                        // Draw from right of first to left of second
                        // But we need to check which one is to the left visually
                        if (pPos.x < partPos.x) {
                            drawPartnerLine(pPos.right.x, pPos.right.y, partPos.left.x, partPos.left.y);
                        } else {
                            drawPartnerLine(pPos.left.x, pPos.left.y, partPos.right.x, partPos.right.y);
                        }
                    }
                }
            });
        });
    }

    organizeByGeneration(people) {
        // Improved layout algorithm:
        // 1. Identify roots (nodes with no parents in the current set).
        // 2. Recursively assign generations.
        // 3. Handle disconnected components.

        const generations = [];
        const personGen = new Map(); // Store gen for each person

        // Helper to set generation
        const setGen = (id, gen) => {
            // If already visited and new gen is greater, update it (push down)
            // This handles cases where a node is a child via multiple paths or added later
            if (personGen.has(id)) {
                if (gen > personGen.get(id)) {
                    personGen.set(id, gen);
                } else {
                    return; // Already deeper or same
                }
            } else {
                personGen.set(id, gen);
            }

            const person = store.getPerson(id);
            if (!person) return;

            // Propagate to children
            person.children.forEach(childId => {
                setGen(childId, gen + 1);
            });

            // Partners should ideally be on the same generation
            // But if a partner is already placed deeper, we might have a conflict.
            // For now, let's try to enforce partner = same gen.
            // But if partner is a child of someone else in a lower gen, that takes precedence?
            // Let's assume partners are same gen unless forced otherwise by parentage.
            person.partners.forEach(partnerId => {
                // Only set if not set or if we are pushing down?
                // If we force partner to same gen, we might violate their parent constraint.
                // Let's only set if not visited.
                if (!personGen.has(partnerId)) {
                    setGen(partnerId, gen);
                }
            });
        };

        // Find true roots (people with no parents in the list)
        const roots = people.filter(p => p.parents.length === 0);

        roots.forEach(root => {
            setGen(root.id, 0);
        });

        // Handle disconnected loops or people with parents not in list (if any)
        people.forEach(p => {
            if (!personGen.has(p.id)) {
                // Treat as root if not visited yet
                setGen(p.id, 0);
            }
        });

        // Build generations array
        personGen.forEach((gen, id) => {
            if (!generations[gen]) generations[gen] = [];
            const person = store.getPerson(id);
            if (person) generations[gen].push(person);
        });

        return generations;
    }

    createNode(person) {
        const el = document.createElement('div');
        el.className = `tree-node ${person.gender || 'male'}`;
        el.dataset.id = person.id;

        el.innerHTML = `
      <div class="node-avatar" style="background-image: url('${person.photoUrl || 'https://via.placeholder.com/100'}')"></div>
      <div class="node-info">
        <div class="node-name">${person.name}</div>
        <div class="node-date">${person.birthDate}</div>
      </div>
    `;

        // Click to select
        el.onclick = (e) => {
            e.stopPropagation(); // Prevent container click
            this.selectNode(el, person);
        };

        return el;
    }

    selectNode(nodeEl, person) {
        // Deselect others
        this.container.querySelectorAll('.tree-node.selected').forEach(n => n.classList.remove('selected'));
        this.container.querySelectorAll('.action-menu').forEach(m => m.remove());

        nodeEl.classList.add('selected');

        // Create Action Menu
        const menu = document.createElement('div');
        menu.className = 'action-menu';
        menu.innerHTML = `
        <button class="btn-action edit" title="Edit">✏️</button>
        <button class="btn-action add-child" title="Add Child">👶</button>
        <button class="btn-action add-partner" title="Add Partner">❤️</button>
        <button class="btn-action add-parent" title="Add Parent">⬆️</button>
        <button class="btn-action delete" title="Delete">🗑️</button>
      `;

        // Appending to node is easier for positioning but might be clipped if overflow hidden on node (it's not).
        // But node has transform which might affect fixed/absolute children.
        // Let's append to the node.
        nodeEl.appendChild(menu);

        // Event listeners
        menu.querySelector('.edit').onclick = (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('edit-person', { detail: person.id })); };
        menu.querySelector('.add-child').onclick = (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('add-child', { detail: person.id })); };
        menu.querySelector('.add-partner').onclick = (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('add-partner', { detail: person.id })); };
        menu.querySelector('.add-parent').onclick = (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('add-parent', { detail: person.id })); };
        menu.querySelector('.delete').onclick = (e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent('delete-person', { detail: person.id }));
        };
    }

    setupPanZoom() {
        // Basic pan/zoom logic
        this.container.onmousedown = (e) => {
            if (e.target.closest('.tree-node') || e.target.closest('.action-menu')) return;

            // Deselect if clicking empty space
            this.container.querySelectorAll('.tree-node.selected').forEach(n => n.classList.remove('selected'));
            this.container.querySelectorAll('.action-menu').forEach(m => m.remove());

            e.preventDefault();
            this.start = { x: e.clientX - this.pointX, y: e.clientY - this.pointY };
            this.panning = true;
        }

        this.container.onmousemove = (e) => {
            if (!this.panning) return;
            e.preventDefault();
            this.pointX = e.clientX - this.start.x;
            this.pointY = e.clientY - this.start.y;
            this.updateTransform();
        }

        this.container.onmouseup = () => this.panning = false;
        this.container.onmouseleave = () => this.panning = false;

        this.container.onwheel = (e) => {
            e.preventDefault();
            const xs = (e.clientX - this.pointX) / this.scale;
            const ys = (e.clientY - this.pointY) / this.scale;
            const delta = -e.deltaY;

            (delta > 0) ? (this.scale *= 1.1) : (this.scale /= 1.1);

            this.pointX = e.clientX - xs * this.scale;
            this.pointY = e.clientY - ys * this.scale;

            this.updateTransform();
        }
    }

    updateTransform() {
        const content = this.container.querySelector('.tree-content');
        if (content) {
            content.style.transform = `translate(${this.pointX}px, ${this.pointY}px) scale(${this.scale})`;
        }
    }
}
