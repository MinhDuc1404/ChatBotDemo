// node-manager.js - Quản lý việc tạo và cập nhật nodes

const NodeManager = (function() {
    let nodes = [];
    let nodeId = 0;
    let canvas;
    
    function init(canvasInstance) {
        canvas = canvasInstance;
        return this;
    }
    
    function getAllNodes() {
        return nodes;
    }
    
    // Cập nhật transform của node
    function updateNodeTransform(node, transform) {
        if (!transform) {
            transform = WorkflowCanvas.getCurrentTransform();
        }
        
        const originalLeft = parseFloat(node.dataset.originalLeft);
        const originalTop = parseFloat(node.dataset.originalTop);
        
        // Tính toán vị trí hiển thị dựa trên transform hiện tại
        const x = transform.x + originalLeft * transform.k;
        const y = transform.y + originalTop * transform.k;
        
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        node.style.transform = `scale(${transform.k})`;
        node.style.transformOrigin = '0 0';
    }
    
    // Cập nhật tất cả các node
    function updateAllNodePositions(transform) {
        nodes.forEach(node => {
            updateNodeTransform(node.element, transform);
        });
    }
    
    // Tạo node mới
    function createNode(type, x, y) {
        const id = 'node-' + nodeId++;
        const node = document.createElement('div');
        node.className = `workflow-node ${type}-node`;
        node.id = id;
        node.dataset.originalLeft = x;
        node.dataset.originalTop = y;
        node.style.position = 'absolute';
        updateNodeTransform(node);
        
        const header = document.createElement('div');
        header.className = 'node-header';
        let nodeName = "";
        switch(type) {
            case 'input': nodeName = "Input Node"; break;
            case 'form': nodeName = "Form Node"; break;
            case 'text': nodeName = "Text Node"; break;
            case 'gmail': nodeName = "Gmail Webhook"; break;
        }
        header.textContent = nodeName;
        node.appendChild(header);
        
        // Tạo nội dung theo loại node
        createNodeContent(node, type);
        
        // Thêm dataset config
        node.dataset.config = JSON.stringify({
            question: "",
            apiUrl: "",
            apiKey: "",
            gmailConfig: {
                email: "",
                refreshToken: "",
                clientId: "",
                clientSecret: "",
                webhookUrl: ""
            }
        });
        
        // Thêm connectors
        addConnectors(node, type, id);
        
        // Thêm sự kiện
        node.addEventListener('dblclick', (e) => {
            if (!e.target.classList.contains('connector')) {
                ConfigManager.showConfigDialog(node);
            }
        });
        
        node.addEventListener('mousedown', startDragNode);
        
        // Thêm vào DOM và lưu vào danh sách nodes
        const mainContainer = document.getElementById('main-container');
        mainContainer.appendChild(node);
        
        nodes.push({
            id: id,
            type: type,
            element: node
        });
        
        return node;
    }
    
    // Tạo nội dung node dựa vào loại
    function createNodeContent(node, type) {
        if (type === 'input') {
            const textarea = document.createElement('textarea');
            textarea.className = 'input-textarea';
            textarea.placeholder = 'Enter your question here...';
            node.appendChild(textarea);
        } else if (type === 'form') {
            const select = document.createElement('select');
            const textform = document.createElement('div');
            textform.className = 'result-area';
            select.innerHTML = `
                <option value="rag">RAG Tool</option>
                <option value="search">Search Tool</option>
            `;
            node.appendChild(select);
            node.append(textform);
        } else if (type === 'text') {
            const resultArea = document.createElement('div');
            resultArea.className = 'result-area';
            resultArea.innerHTML = '<p>Results will appear here</p>';
            node.appendChild(resultArea);
        } else if (type === 'gmail') {
            const gmailConfig = document.createElement('div');
            gmailConfig.className = 'gmail-config';
            gmailConfig.innerHTML = `
                <div class="gmail-status">
                    <p>Trạng thái: <span class="status-text">Chưa kết nối</span></p>
                    <button class="connect-btn">Kết nối Gmail</button>
                </div>
                <div class="gmail-info">
                    <p>Webhook sẽ tự động nhận email và xử lý</p>
                </div>
            `;
            node.appendChild(gmailConfig);  
            
            // Thêm nút kết nối Gmail
            const connectBtn = gmailConfig.querySelector('.connect-btn');
            connectBtn.addEventListener('click', function() {
                GmailIntegration.setupGmailWebhook(node);
            });
        }
    }
    
    // Thêm connectors vào node
    function addConnectors(node, type, id) {
        if (type !== 'input' && type !== 'gmail') { // Input và Gmail không có input connector
            const inputConnector = document.createElement('div');
            inputConnector.className = 'connector input';
            inputConnector.setAttribute('data-node', id);
            inputConnector.setAttribute('data-type', 'input');
            node.appendChild(inputConnector);
            inputConnector.addEventListener('click', ConnectionManager.handleConnectorClick);
        }
        
        if (type !== 'text') { // Text không có output connector
            const outputConnector = document.createElement('div');
            outputConnector.className = 'connector output';
            outputConnector.setAttribute('data-node', id);
            outputConnector.setAttribute('data-type', 'output');
            node.appendChild(outputConnector);
            outputConnector.addEventListener('click', ConnectionManager.handleConnectorClick);
        }
    }
    
    // Kéo thả node
    function startDragNode(e) {
        if (e.target.classList.contains('connector') || 
            e.target.tagName === 'TEXTAREA' || 
            e.target.tagName === 'INPUT' || 
            e.target.tagName === 'SELECT' ||
            e.target.tagName === 'BUTTON') {
            return;
        }
        
        const node = this;
        const transform = WorkflowCanvas.getCurrentTransform();
        const startX = e.clientX;
        const startY = e.clientY;
        let startLeft = parseFloat(node.dataset.originalLeft || 0);
        let startTop = parseFloat(node.dataset.originalTop || 0);
        
        function dragNode(e) {
            const dx = (e.clientX - startX) / transform.k;
            const dy = (e.clientY - startY) / transform.k;
            const newLeft = startLeft + dx;
            const newTop = startTop + dy;
            
            node.dataset.originalLeft = newLeft;
            node.dataset.originalTop = newTop;
            
            updateNodeTransform(node);
            ConnectionManager.updateConnections(transform);
        }
        
        function stopDragNode() {
            document.removeEventListener('mousemove', dragNode);
            document.removeEventListener('mouseup', stopDragNode);
            WorkflowStorage.saveWorkflowToLocalStorage(); // Lưu vào localStorage
        }
        
        document.addEventListener('mousemove', dragNode);
        document.addEventListener('mouseup', stopDragNode);
    }
    
    function findNodeById(id) {
        return nodes.find(node => node.id === id);
    }
    
    function findNodesByType(type) {
        return nodes.filter(node => node.type === type);
    }
    
    function getNextId() {
        return nodeId;
    }
    
    function setNextId(id) {
        nodeId = id;
    }
    
    return {
        init,
        createNode,
        updateNodeTransform,
        updateAllNodePositions,
        getAllNodes,
        findNodeById,
        findNodesByType,
        getNextId,
        setNextId
    };
})();