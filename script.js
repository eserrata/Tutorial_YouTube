class TaskManager {
    constructor() {
        this.tasks = this.loadTasks();
        this.currentFilter = 'all';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateDate();
        this.render();
        this.updateStats();
    }

    setupEventListeners() {
        // Form submission
        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTask();
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setFilter(e.target.dataset.filter);
            });
        });

        // Clear completed tasks
        document.getElementById('clearCompleted').addEventListener('click', () => {
            this.clearCompletedTasks();
        });
    }

    updateDate() {
        const dateElement = document.getElementById('currentDate');
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        const today = new Date().toLocaleDateString('es-ES', options);
        dateElement.textContent = today;
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    addTask() {
        const input = document.getElementById('taskInput');
        const prioritySelect = document.getElementById('prioritySelect');
        const text = input.value.trim();
        
        if (!text) return;

        const task = {
            id: this.generateId(),
            text: text,
            completed: false,
            priority: prioritySelect.value,
            createdAt: new Date().toISOString()
        };

        this.tasks.unshift(task);
        this.saveTasks();
        this.render();
        this.updateStats();

        // Reset form
        input.value = '';
        prioritySelect.value = 'medium';
        input.focus();
    }

    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.render();
            this.updateStats();
        }
    }

    deleteTask(id) {
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.render();
        this.updateStats();
    }

    setFilter(filter) {
        this.currentFilter = filter;
        
        // Update active button
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.render();
    }

    getFilteredTasks() {
        switch (this.currentFilter) {
            case 'active':
                return this.tasks.filter(t => !t.completed);
            case 'completed':
                return this.tasks.filter(t => t.completed);
            default:
                return this.tasks;
        }
    }

    clearCompletedTasks() {
        const completedCount = this.tasks.filter(t => t.completed).length;
        if (completedCount === 0) return;

        if (confirm(`¿Eliminar ${completedCount} tarea(s) completada(s)?`)) {
            this.tasks = this.tasks.filter(t => !t.completed);
            this.saveTasks();
            this.render();
            this.updateStats();
        }
    }

    formatTime(dateString) {
        const date = new Date(dateString);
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
        
        li.innerHTML = `
            <div class="task-checkbox ${task.completed ? 'checked' : ''}" 
                 onclick="taskManager.toggleTask('${task.id}')"></div>
            <div class="task-content">
                <div class="task-text">${this.escapeHtml(task.text)}</div>
                <div class="task-meta">
                    <span class="priority-badge priority-${task.priority}">
                        ${this.getPriorityLabel(task.priority)}
                    </span>
                    <span class="task-time">${this.formatTime(task.createdAt)}</span>
                </div>
            </div>
            <button class="delete-btn" onclick="taskManager.deleteTask('${task.id}')">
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
        const taskList = document.getElementById('taskList');
        const emptyState = document.getElementById('emptyState');
        const filteredTasks = this.getFilteredTasks();

        if (filteredTasks.length === 0) {
            taskList.style.display = 'none';
            emptyState.style.display = 'block';
            
            // Update empty state message based on filter
            const emptyMessage = emptyState.querySelector('p');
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
            taskList.style.display = 'flex';
            emptyState.style.display = 'none';
            
            // Clear and render tasks
            taskList.innerHTML = '';
            filteredTasks.forEach(task => {
                taskList.appendChild(this.createTaskElement(task));
            });
        }

        // Update clear button state
        const clearBtn = document.getElementById('clearCompleted');
        const completedTasks = this.tasks.filter(t => t.completed);
        clearBtn.disabled = completedTasks.length === 0;
    }

    updateStats() {
        const taskCount = document.getElementById('taskCount');
        const activeTasks = this.tasks.filter(t => !t.completed);
        const completedTasks = this.tasks.filter(t => t.completed);
        
        let countText = '';
        if (this.tasks.length === 0) {
            countText = '0 tareas';
        } else if (completedTasks.length === 0) {
            countText = `${this.tasks.length} tarea${this.tasks.length > 1 ? 's' : ''} activa${this.tasks.length > 1 ? 's' : ''}`;
        } else {
            countText = `${activeTasks.length} activa${activeTasks.length !== 1 ? 's' : ''}, ${completedTasks.length} completada${completedTasks.length !== 1 ? 's' : ''}`;
        }
        
        taskCount.textContent = countText;

        // Update progress bar
        const progressFill = document.getElementById('progressFill');
        const progress = this.tasks.length > 0 ? (completedTasks.length / this.tasks.length) * 100 : 0;
        progressFill.style.width = `${progress}%`;
    }

    saveTasks() {
        localStorage.setItem('dailyTasks', JSON.stringify(this.tasks));
    }

    loadTasks() {
        const saved = localStorage.getItem('dailyTasks');
        return saved ? JSON.parse(saved) : [];
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.taskManager = new TaskManager();
});

// Add some demo tasks for first-time users
if (!localStorage.getItem('dailyTasks')) {
    const demoTasks = [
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
    localStorage.setItem('dailyTasks', JSON.stringify(demoTasks));
}
