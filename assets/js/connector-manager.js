// connection-manager.js - Quản lý các kết nối giữa các nodes

const ConnectionManager = (function() {
    let connections = [];
    let activeConnector = null;
    let tempConnection = null;
    let canvas;
    let svg;
    let g;
    
    function init(canvasInstance) {
        canvas = canvasInstance;
        svg = WorkflowCanvas.getSvg();
        g = WorkflowCanvas.getGroup();
        return this;
    }
    
    function getAllConnections() {
        return connections;
    }
    
    // Xử lý click vào connector
    function handleConnectorClick(e) {
        const connector = e.target;
        
        if (!activeConnector) {
            activeConnector = connector;
            connector.classList.add('active');
            
            const transform = WorkflowCanvas.getCurrentTransform();
            const connectorRect = connector.getBoundingClientRect();
            const svgRect = svg.node().getBoundingClientRect();
            
            const connectorCenterX = connectorRect.left + connectorRect.width / 2;
            const connectorCenterY = connectorRect.top + connectorRect.height / 2;
            
            const x1 = (connectorCenterX - svgRect.left - transform.x) / transform.k;
            const y1 = (connectorCenterY - svgRect.top - transform.y) / transform.k;
            
            tempConnection = g.append('path')
                .attr('class', 'connection')
                .attr('d', `M ${x1},${y1} L ${x1},${y1}`);
            
            svg.on('mousemove', updateTempConnection);
        } else {
            const type1 = activeConnector.getAttribute('data-type');
            const type2 = connector.getAttribute('data-type');
            
            if (type1 !== type2) {
                const node1 = activeConnector.getAttribute('data-node');
                const node2 = connector.getAttribute('data-node');
                
                let sourceNode, targetNode, sourceConnector, targetConnector;
                if (type1 === 'output') {
                    sourceConnector = activeConnector;
                    targetConnector = connector;
                    sourceNode = node1;
                    targetNode = node2;
                } else {
                    sourceConnector = connector;
                    targetConnector = activeConnector;
                    sourceNode = node2;
                    targetNode = node1;
                }
                
                createConnection(sourceNode, targetNode, sourceConnector, targetConnector);
            }
            
            activeConnector.classList.remove('active');
            activeConnector = null;
            
            if (tempConnection) {
                tempConnection.remove();
                tempConnection = null;
            }
            svg.on('mousemove', null);
        }
    }
    
    // Cập nhật đường kết nối tạm thời khi di chuyển chuột
    function updateTempConnection(event) {
        if (tempConnection && activeConnector) {
            const transform = WorkflowCanvas.getCurrentTransform();
            const svgRect = svg.node().getBoundingClientRect();
            const connectorRect = activeConnector.getBoundingClientRect();
            
            const connectorCenterX = connectorRect.left + connectorRect.width / 2;
            const connectorCenterY = connectorRect.top + connectorRect.height / 2;
            
            const x1 = (connectorCenterX - svgRect.left - transform.x) / transform.k;
            const y1 = (connectorCenterY - svgRect.top - transform.y) / transform.k;
            const x2 = (event.clientX - svgRect.left - transform.x) / transform.k;
            const y2 = (event.clientY - svgRect.top - transform.y) / transform.k;
            
            const path = generateConnectionPath(x1, y1, x2, y2);
            tempConnection.attr('d', path);
        }
    }
    
    // Tạo kết nối cố định giữa hai node
    function createConnection(sourceNodeId, targetNodeId, sourceConnector, targetConnector) {
        const sourceConnectorRect = sourceConnector.getBoundingClientRect();
        const targetConnectorRect = targetConnector.getBoundingClientRect();
        const svgRect = svg.node().getBoundingClientRect();
        const transform = WorkflowCanvas.getCurrentTransform();
        
        const sourceCenterX = sourceConnectorRect.left + sourceConnectorRect.width / 2;
        const sourceCenterY = sourceConnectorRect.top + sourceConnectorRect.height / 2;
        const targetCenterX = targetConnectorRect.left + targetConnectorRect.width / 2;
        const targetCenterY = targetConnectorRect.top + targetConnectorRect.height / 2;
        
        const x1 = (sourceCenterX - svgRect.left - transform.x) / transform.k;
        const y1 = (sourceCenterY - svgRect.top - transform.y) / transform.k;
        const x2 = (targetCenterX - svgRect.left - transform.x) / transform.k;
        const y2 = (targetCenterY - svgRect.top - transform.y) / transform.k;
        
        const path = generateConnectionPath(x1, y1, x2, y2);
        
        const connection = g.append('path')
            .attr('class', 'connection connection-active')
            .attr('d', path)
            .attr('data-source', sourceNodeId)
            .attr('data-target', targetNodeId);
        
        const arrow = g.append('polygon')
            .attr('class', 'arrow arrow-active')
            .attr('points', '0,-5 10,0 0,5')
            .attr('transform', `translate(${x2 - 10},${y2}) rotate(0)`);
        
        connections.push({
            path: connection,
            arrow: arrow,
            sourceId: sourceNodeId,
            targetId: targetNodeId,
            sourceType: document.getElementById(sourceNodeId).classList.contains('input-node') ? 'input' : 
                        document.getElementById(sourceNodeId).classList.contains('form-node') ? 'form' : 
                        document.getElementById(sourceNodeId).classList.contains('gmail-node') ? 'gmail' : 'text',
            targetType: document.getElementById(targetNodeId).classList.contains('input-node') ? 'input' : 
                        document.getElementById(targetNodeId).classList.contains('form-node') ? 'form' : 'text'
        });
        
        updateConnections();
    }
    
    // Tạo đường cong Bezier cho kết nối
    function generateConnectionPath(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const offsetX = Math.min(80, dx * 0.5);
        return `M ${x1},${y1} C ${x1 + offsetX},${y1} ${x2 - offsetX},${y2} ${x2},${y2}`;
    }
    
    // Cập nhật tất cả kết nối
    function updateConnections(transform) {
        if (!transform) transform = WorkflowCanvas.getCurrentTransform();
        const svgRect = svg.node().getBoundingClientRect();
        
        connections.forEach(conn => {
            const sourceNode = document.getElementById(conn.sourceId);
            const targetNode = document.getElementById(conn.targetId);
            
            if (sourceNode && targetNode) {
                const sourceConnector = sourceNode.querySelector('.connector.output');
                const targetConnector = targetNode.querySelector('.connector.input');
                
                if (sourceConnector && targetConnector) {
                    const sourceConnectorRect = sourceConnector.getBoundingClientRect();
                    const targetConnectorRect = targetConnector.getBoundingClientRect();
                    
                    const sourceCenterX = sourceConnectorRect.left + sourceConnectorRect.width / 2;
                    const sourceCenterY = sourceConnectorRect.top + sourceConnectorRect.height / 2;
                    const targetCenterX = targetConnectorRect.left + targetConnectorRect.width / 2;
                    const targetCenterY = targetConnectorRect.top + targetConnectorRect.height / 2;
                    
                    const x1 = (sourceCenterX - svgRect.left - transform.x) / transform.k;
                    const y1 = (sourceCenterY - svgRect.top - transform.y) / transform.k;
                    const x2 = (targetCenterX - svgRect.left - transform.x) / transform.k;
                    const y2 = (targetCenterY - svgRect.top - transform.y) / transform.k;
                    
                    const path = generateConnectionPath(x1, y1, x2, y2);
                    conn.path.attr('d', path);
                    
                    conn.arrow.attr('transform', `translate(${x2 - 10},${y2}) rotate(0)`);
                }
            }
        });
    }
    
    // Xóa tất cả các kết nối
    function clearConnections() {
        connections.forEach(conn => {
            conn.path.remove();
            conn.arrow.remove();
        });
        connections = [];
    }
    
    return {
        init,
        handleConnectorClick,
        createConnection,
        updateConnections,
        clearConnections,
        getAllConnections
    };
})();