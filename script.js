const STORAGE_KEY = 'dailyTasks';
const DEMO_MODE = false;
const PRIORITIES = new Set(['low', 'medium', 'high']);

class TaskStorage {
    static save(tasks) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    }

    static load() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return [];
        }

        try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
                return [];
            }

            return parsed
                .map(task => TaskStorage.normalizeTask(task))
                .filter(Boolean);
        } catch (_error) {
            localStorage.removeItem(STORAGE_KEY);
            return [];
        }
    }

    static normalizeTask(task) {
        if (!task || typeof task !== 'object') {
            return null;
        }

        const text = typeof task.text === 'string' ? task.text.trim() : '';
        const createdAt = typeof task.createdAt === 'string' && !Number.isNaN(new Date(task.createdAt).getTime())
            ? task.createdAt
            : new Date().toISOString();

        if (!text) {
            return null;
        }

        return {
            id: typeof task.id === 'string' && task.id.trim() ? task.id : TaskManager.createId(),
            text,
            completed: Boolean(task.completed),
            priority: PRIORITIES.has(task.priority) ? task.priority : 'medium',
            createdAt
        };
    }
}

class TaskManager {
    constructor() {
        this.tasks = this.loadInitialTasks();
        this.currentFilter = 'all';
        this.relativeTimeTimer = null;
        this.elements = this.cacheElements();
        this.init();
    }

    static createId() {
        if (window.crypto?.randomUUID) {
            return crypto.randomUUID();
        }

        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    cacheElements() {
        return {
            taskForm: document.getElementById('taskForm'),
            taskInput: document.getElementById('taskInput'),
            prioritySelect: document.getElementById('prioritySelect'),
            taskList: document.getElementById('taskList'),
            emptyState: document.getElementById('emptyState'),
            taskCount: document.getElementById('taskCount'),
            clearCompletedBtn: document.getElementById('clearCompleted'),
            progressFill: document.getElementById('progressFill'),
            currentDate: document.getElementById('currentDate')
        };
    }

    init() {
        this.setupEventListeners();
        this.updateDate();
        this.render();
        this.updateStats();
        this.startRelativeTimeUpdates();
    }

    setupEventListeners() {
        this.elements.taskForm.addEventListener('submit', (event) => {
            event.preventDefault();
            this.addTask();
        });

        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (event) => {
                this.setFilter(event.currentTarget.dataset.filter);
            });
        });

        this.elements.taskList.addEventListener('click', (event) => {
            const toggleButton = event.target.closest('[data-action="toggle"]');
            if (toggleButton) {
                this.toggleTask(toggleButton.dataset.taskId);
                return;
            }

            const deleteButton = event.target.closest('[data-action="delete"]');
            if (deleteButton) {
                this.deleteTask(deleteButton.dataset.taskId);
            }
        });

        this.elements.clearCompletedBtn.addEventListener('click', () => {
            this.clearCompletedTasks();
        });
    }

    startRelativeTimeUpdates() {
        this.relativeTimeTimer = window.setInterval(() => {
            this.refreshVisibleTimes();
        }, 60000);
    }

    refreshVisibleTimes() {
        this.elements.taskList.querySelectorAll('.task-time').forEach(timeElement => {
            timeElement.textContent = this.formatTime(timeElement.dataset.createdAt);
        });
    }

    updateDate() {
        const options = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        const today = new Date().toLocaleDateString('es-ES', options);
        this.elements.currentDate.textContent = today;
    }

    loadInitialTasks() {
        const savedTasks = TaskStorage.load();
        if (savedTasks.length > 0) {
            return savedTasks;
        }

        if (DEMO_MODE) {
            const demoTasks = this.getDemoTasks();
            TaskStorage.save(demoTasks);
            return demoTasks;
        }

        return [];
    }

    addTask() {
        const text = this.elements.taskInput.value.trim();
        if (!text) {
            return;
        }

        const task = {
            id: TaskManager.createId(),
            text,
            completed: false,
            priority: PRIORITIES.has(this.elements.prioritySelect.value) ? this.elements.prioritySelect.value : 'medium',
            createdAt: new Date().toISOString()
        };

        this.tasks.unshift(task);
        this.persistAndRender();

        this.elements.taskInput.value = '';
        this.elements.prioritySelect.value = 'medium';
        this.elements.taskInput.focus();
    }

    toggleTask(id) {
        const task = this.tasks.find(item => item.id === id);
        if (!task) {
            return;
        }

        task.completed = !task.completed;
        this.persistAndRender();
    }

    deleteTask(id) {
        this.tasks = this.tasks.filter(task => task.id !== id);
        this.persistAndRender();
    }

    setFilter(filter) {
        this.currentFilter = filter;

        document.querySelectorAll('.filter-btn').forEach(btn => {
            const isActive = btn.dataset.filter === filter;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });

        this.render();
    }

    getFilteredTasks() {
        switch (this.currentFilter) {
            case 'active':
                return this.tasks.filter(task => !task.completed);
            case 'completed':
                return this.tasks.filter(task => task.completed);
            default:
                return this.tasks;
        }
    }

    clearCompletedTasks() {
        const completedCount = this.tasks.filter(task => task.completed).length;
        if (completedCount === 0) {
            return;
        }

        if (confirm(`¿Eliminar ${completedCount} tarea(s) completada(s)?`)) {
            this.tasks = this.tasks.filter(task => !task.completed);
            this.persistAndRender();
        }
    }

    formatTime(dateString) {
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) {
            return 'fecha inválida';
        }

        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'ahora';
        if (diffMins < 60) return `hace ${diffMins} min`;
        if (diffHours < 24) return `hace ${diffHours} h`;
        if (diffDays < 7) return `hace ${diffDays} d`;

        return date.toLocaleDateString('es-ES');
    }

    getPriorityLabel(priority) {
        const labels = {
            high: 'Alta',
            medium: 'Media',
            low: 'Baja'
        };
        return labels[priority] || 'Media';
    }

    createTaskElement(task) {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;

        const toggleLabel = task.completed
            ? `Marcar como pendiente: ${task.text}`
            : `Marcar como completada: ${task.text}`;

        li.innerHTML = `
            <button
                class="task-checkbox ${task.completed ? 'checked' : ''}"
                type="button"
                data-action="toggle"
                data-task-id="${task.id}"
                aria-label="${this.escapeHtml(toggleLabel)}"
                aria-pressed="${task.completed}"
                title="${task.completed ? 'Marcar pendiente' : 'Marcar completada'}"
            ></button>
            <div class="task-content">
                <div class="task-text">${this.escapeHtml(task.text)}</div>
                <div class="task-meta">
                    <span class="priority-badge priority-${task.priority}">
                        ${this.getPriorityLabel(task.priority)}
                    </span>
                    <span class="task-time" data-created-at="${task.createdAt}">${this.formatTime(task.createdAt)}</span>
                </div>
            </div>
            <button
                class="delete-btn"
                type="button"
                data-action="delete"
                data-task-id="${task.id}"
                aria-label="Eliminar tarea: ${this.escapeHtml(task.text)}"
                title="Eliminar tarea"
            >
                Eliminar
            </button>
        `;

        return li;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    render() {
        const filteredTasks = this.getFilteredTasks();

        if (filteredTasks.length === 0) {
            this.elements.taskList.style.display = 'none';
            this.elements.emptyState.style.display = 'block';

            const emptyMessage = this.elements.emptyState.querySelector('p');
            switch (this.currentFilter) {
                case 'active':
                    emptyMessage.textContent = 'No hay tareas activas. ¡Todas completadas!';
                    break;
                case 'completed':
                    emptyMessage.textContent = 'No hay tareas completadas aún.';
                    break;
                default:
                    emptyMessage.textContent = 'No hay tareas aún. ¡Agrega tu primera tarea!';
            }
        } else {
            this.elements.taskList.style.display = 'flex';
            this.elements.emptyState.style.display = 'none';

            this.elements.taskList.innerHTML = '';
            filteredTasks.forEach(task => {
                this.elements.taskList.appendChild(this.createTaskElement(task));
            });
        }

        const completedTasks = this.tasks.filter(task => task.completed);
        this.elements.clearCompletedBtn.disabled = completedTasks.length === 0;
    }

    updateStats() {
        const activeTasks = this.tasks.filter(task => !task.completed);
        const completedTasks = this.tasks.filter(task => task.completed);

        let countText = '';
        if (this.tasks.length === 0) {
            countText = '0 tareas';
        } else if (completedTasks.length === 0) {
            countText = `${this.tasks.length} tarea${this.tasks.length > 1 ? 's' : ''} activa${this.tasks.length > 1 ? 's' : ''}`;
        } else {
            countText = `${activeTasks.length} activa${activeTasks.length !== 1 ? 's' : ''}, ${completedTasks.length} completada${completedTasks.length !== 1 ? 's' : ''}`;
        }

        this.elements.taskCount.textContent = countText;

        const progress = this.tasks.length > 0 ? (completedTasks.length / this.tasks.length) * 100 : 0;
        this.elements.progressFill.style.width = `${progress}%`;
    }

    persistAndRender() {
        TaskStorage.save(this.tasks);
        this.render();
        this.updateStats();
    }

    getDemoTasks() {
        return [
            {
                id: 'demo1',
                text: 'Revisar correos importantes',
                completed: false,
                priority: 'high',
                createdAt: new Date(Date.now() - 3600000).toISOString()
            },
            {
                id: 'demo2',
                text: 'Hacer ejercicio de 30 minutos',
                completed: false,
                priority: 'medium',
                createdAt: new Date(Date.now() - 7200000).toISOString()
            },
            {
                id: 'demo3',
                text: 'Leer 10 páginas de un libro',
                completed: true,
                priority: 'low',
                createdAt: new Date(Date.now() - 10800000).toISOString()
            }
        ];
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.taskManager = new TaskManager();
});
