class MasonryLayout {
    constructor(container, options = {}) {
        this.container = container;
        this.gap = options.gap || 8;
        this.columns = 2;
        this.columnWidth = 0;
        this.columnHeights = []; // Altura acumulada por columna
        this.items = [];         // { element, columnIndex, top, height, finalHeight }
        
        this.init();
    }
    
    init() {
        // El contenedor debe ser position: relative
        this.container.style.position = 'relative';
        
        this.calculateColumns();
        window.addEventListener('resize', this.debounce(this.handleResize.bind(this), 150));
    }
    
    debounce(fn, wait) {
        let t;
        return (...args) => {
            clearTimeout(t);
            t = setTimeout(() => fn(...args), wait);
        };
    }
    
    calculateColumns() {
        const width = window.innerWidth;
        
        if (width < 480) {
            this.columns = 2;
        } else if (width >= 480 && width < 640) {
            this.columns = 2;
        } else if (width >= 640 && width < 768) {
            this.columns = 2;
        } else if (width >= 768 && width < 1024) {
            this.columns = 3;
        } else if (width >= 1024 && width < 1280) {
            this.columns = 5;
        } else if (width >= 1280 && width < 1536) {
            this.columns = 6;
        } else {
            this.columns = 7;
        }
        
        const containerWidth = this.container.clientWidth;
        this.columnWidth = (containerWidth - (this.gap * (this.columns - 1))) / this.columns;
    }
    
    createColumns() {
        // Compatibilidad: ya no creamos columnas físicas.
        // Solo reiniciamos el estado del layout.
        this.container.innerHTML = '';
        this.columnHeights = Array(this.columns).fill(0);
        this.items = [];
        this.container.style.position = 'relative';
        this.container.style.height = '0px';
    }
    
    addItems(items) {
        items.forEach(item => this.addItem(item));
    }
    
    addItem(itemElement) {
        // Asegurar posicionamiento absoluto
        itemElement.style.position = 'absolute';
        itemElement.style.width = `${this.columnWidth}px`;
        itemElement.style.margin = '0';
        
        // 1. Encontrar la columna más corta (algoritmo de Pinterest)
        let columnIndex = 0;
        let minHeight = this.columnHeights[0] ?? 0;
        for (let i = 1; i < this.columns; i++) {
            const h = this.columnHeights[i] ?? 0;
            if (h < minHeight) {
                minHeight = h;
                columnIndex = i;
            }
        }
        
        // 2. Calcular posición
        const left = columnIndex * (this.columnWidth + this.gap);
        const top = minHeight;
        
        itemElement.style.left = `${left}px`;
        itemElement.style.top = `${top}px`;
        
        // 3. Agregar al DOM
        this.container.appendChild(itemElement);
        
        // 4. Guardar referencia
        const itemRef = {
            element: itemElement,
            columnIndex,
            top,
            height: 0,
            finalHeight: null
        };
        this.items.push(itemRef);
        
        // 5. Medir la altura real
        const measuredHeight = itemElement.offsetHeight;
        
        if (measuredHeight > 0) {
            this.commitHeight(itemRef, measuredHeight);
        } else {
            this.observeItem(itemRef);
        }
    }
    
    observeItem(itemRef) {
        const itemElement = itemRef.element;
        const img = itemElement.querySelector('img');
        
        const measure = () => {
            if (itemRef.finalHeight !== null) return;
            const height = itemElement.offsetHeight;
            if (height > 0) {
                this.commitHeight(itemRef, height);
            }
        };
        
        if (img) {
            if (img.complete && img.naturalHeight > 0) {
                requestAnimationFrame(measure);
            } else {
                img.addEventListener('load', measure, { once: true });
                img.addEventListener('error', measure, { once: true });
            }
        } else {
            requestAnimationFrame(measure);
        }
    }
    
    commitHeight(itemRef, height) {
        if (itemRef.finalHeight !== null) return;
        
        itemRef.height = height;
        itemRef.finalHeight = height;
        
        const columnIndex = itemRef.columnIndex;
        const newHeight = itemRef.top + height + this.gap;
        
        this.columnHeights[columnIndex] = Math.max(
            this.columnHeights[columnIndex] ?? 0,
            newHeight
        );
        
        this.updateContainerHeight();
    }
    
    updateContainerHeight() {
        const maxHeight = Math.max(0, ...this.columnHeights);
        this.container.style.height = `${maxHeight}px`;
    }
    
    handleResize() {
        this.reorganize();
    }
    
    reorganize() {
        if (this.items.length === 0) {
            this.calculateColumns();
            this.container.style.height = '0px';
            return;
        }
        
        const elements = this.items.map(i => i.element);
        
        this.container.innerHTML = '';
        this.calculateColumns();
        this.items = [];
        this.columnHeights = Array(this.columns).fill(0);
        this.container.style.height = '0px';
        
        elements.forEach(el => {
            el.style.position = '';
            el.style.width = '';
            el.style.left = '';
            el.style.top = '';
            el.style.margin = '';
            this.addItem(el);
        });
    }
    
    getTotalHeight() {
        return Math.max(0, ...this.columnHeights);
    }
    
    // =============================================
    // SKELETON LOADERS
    // =============================================
    
    createSkeletonLoaders(count = 12) {
        this.calculateColumns();
        
        const container = document.createElement('div');
        container.className = 'skeleton-masonry-container';
        
        const tempHeights = Array(this.columns).fill(0);
        
        for (let i = 0; i < count; i++) {
            const skeleton = this.createSkeletonItem();
            
            // Encontrar columna más corta
            let colIdx = 0;
            let minH = tempHeights[0];
            for (let c = 1; c < this.columns; c++) {
                if (tempHeights[c] < minH) {
                    minH = tempHeights[c];
                    colIdx = c;
                }
            }
            
            const h = parseInt(skeleton.style.height) || 250;
            skeleton.style.position = 'absolute';
            skeleton.style.width = `${this.columnWidth}px`;
            skeleton.style.left = `${colIdx * (this.columnWidth + this.gap)}px`;
            skeleton.style.top = `${minH}px`;
            
            tempHeights[colIdx] = minH + h + this.gap;
            container.appendChild(skeleton);
        }
        
        // Ajustar altura del contenedor de skeletons
        container.style.height = `${Math.max(...tempHeights)}px`;
        
        return container;
    }
    
    createSkeletonItem() {
        const skeleton = document.createElement('div');
        skeleton.className = 'skeleton-item';
        
        const types = ['vertical', 'horizontal', 'square'];
        const type = types[Math.floor(Math.random() * types.length)];
        
        let height;
        switch (type) {
            case 'vertical':
                height = [200, 300, 400][Math.floor(Math.random() * 3)];
                break;
            case 'horizontal':
                height = [150, 180][Math.floor(Math.random() * 2)];
                break;
            default:
                height = 250;
        }
        
        skeleton.style.height = `${height}px`;
        return skeleton;
    }
    
    // =============================================
    // MÉTODOS DE COMPATIBILIDAD
    // =============================================
    
    setAlgorithm() {
        // Ya no aplica
    }
    
    getLayoutStats() {
        return {
            totalItems: this.items.length,
            columns: this.columns,
            columnHeights: this.columnHeights,
            algorithm: 'pinterest-absolute'
        };
    }
    
    forceRedistribution() {
        this.reorganize();
    }
}