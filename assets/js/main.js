// main.js - Điểm khởi đầu cho ứng dụng workflow editor

document.addEventListener('DOMContentLoaded', function() {
    // Khởi tạo các module
    const canvas = WorkflowCanvas.init('#workflow-canvas');
    NodeManager.init(canvas);
    ConnectionManager.init(canvas);
    UIManager.init();
    
    // Khởi tạo các sự kiện kéo thả
    setupDragAndDrop();
    
    // Kiểm tra OAuth trạng thái từ URL
    checkOAuthStatus();
    
    // Tải workflow từ localStorage nếu có
    WorkflowStorage.loadWorkflowFromLocalStorage();
    
    // Gán các sự kiện cho các nút trên giao diện
    document.getElementById('zoom-in').addEventListener('click', () => {
        canvas.transition().call(canvas.zoom.scaleBy, 1.2);
    });
    
    document.getElementById('zoom-out').addEventListener('click', () => {
        canvas.transition().call(canvas.zoom.scaleBy, 0.8);
    });
    
    document.getElementById('reset-view').addEventListener('click', () => {
        canvas.transition().call(canvas.zoom.transform, d3.zoomIdentity);
    });
    
    document.getElementById('execute-btn').addEventListener('click', WorkflowExecutor.executeWorkflow);
    document.querySelector('.top-menu button:nth-child(1)').onclick = WorkflowStorage.downloadWorkflow;
    
    // Xuất các hàm toàn cục cần thiết
    window.saveWorkflow = WorkflowStorage.saveWorkflow;
    window.loadWorkflow = WorkflowStorage.loadWorkflow;
    window.loadWorkflowFromLocalStorage = WorkflowStorage.loadWorkflowFromLocalStorage;
    window.clearWorkflow = WorkflowStorage.clearWorkflow;
    window.saveConfig = ConfigManager.saveConfig;
    window.closeConfig = ConfigManager.closeConfig;
});

// Thiết lập sự kiện kéo thả từ sidebar vào canvas
function setupDragAndDrop() {
    const blockTypes = document.querySelectorAll('.block-type');
    blockTypes.forEach(block => {
        block.addEventListener('dragstart', function(e) {
            e.dataTransfer.setData('text/plain', this.getAttribute('data-type'));
        });
    });
    
    const mainContainer = document.getElementById('main-container');
    mainContainer.addEventListener('dragover', function(e) {
        e.preventDefault();
    });
    
    mainContainer.addEventListener('drop', function(e) {
        e.preventDefault();
        const type = e.dataTransfer.getData('text/plain');
        if (type) {
            const containerRect = mainContainer.getBoundingClientRect();
            const transform = d3.zoomTransform(WorkflowCanvas.getSvg().node());
            const x_viewport = e.clientX;
            const y_viewport = e.clientY;
            const x_container = x_viewport - containerRect.left;
            const y_container = y_viewport - containerRect.top;
            const originalLeft = (x_container - transform.x) / transform.k;
            const originalTop = (y_container - transform.y) / transform.k;
            
            NodeManager.createNode(type, originalLeft, originalTop);
        }
    });
}

// Kiểm tra trạng thái OAuth từ URL (sử dụng cho Gmail webhook)
function checkOAuthStatus() {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    if (code) {
        const nodeId = localStorage.getItem('gmailAuthNodeId');
        if (nodeId) {
            console.log("Đã nhận code OAuth:", code);
            console.log("Node ID:", nodeId);
            
            const authNode = document.getElementById(nodeId);
            if (authNode) {
                const nodeConfig = JSON.parse(authNode.dataset.config || '{}');
                if (nodeConfig.gmailConfig) {
                    GmailIntegration.exchangeCodeForTokens(
                        code, 
                        nodeConfig.gmailConfig.clientId, 
                        nodeConfig.gmailConfig.clientSecret, 
                        window.location.origin + window.location.pathname, 
                        function(tokens) {
                            // Lưu refresh token
                            nodeConfig.gmailConfig.refreshToken = tokens.refresh_token;
                            authNode.dataset.config = JSON.stringify(nodeConfig);
                            // Cập nhật trạng thái node
                            GmailIntegration.updateGmailNodeStatus(authNode, nodeConfig.gmailConfig);
                            // Đăng ký webhook với server
                            GmailIntegration.registerGmailWebhook(nodeConfig.gmailConfig);
                            alert("Kết nối Gmail thành công!");
                        }
                    );
                }
            } else {
                console.error("Không tìm thấy node với ID:", nodeId);
                alert("Không tìm thấy node Gmail. Vui lòng thử lại.");
            }
        }
        // Xóa code từ URL để tránh xử lý lại
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}