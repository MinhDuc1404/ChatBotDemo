// workflow-canvas.js - Quản lý canvas và zoom

const WorkflowCanvas = (function() {
    let svg;
    let g;
    let zoom;
    
    function init(selector) {
        svg = d3.select(selector)
            .attr('width', '100%')
            .attr('height', '100%');
        
        g = svg.append('g');
        
        // Tạo hàm zoom
        zoom = d3.zoom()
            .scaleExtent([0.1, 3])
            .on('zoom', (event) => {
                g.attr('transform', event.transform);
                NodeManager.updateAllNodePositions(event.transform);
                ConnectionManager.updateConnections(event.transform);
            });
        
        svg.call(zoom);
        
        svg.call(zoom).on("wheel.zoom", function(event) {
            if (event.ctrlKey || event.metaKey) {
                event.preventDefault();
                const delta = event.deltaY;
                const scale = delta > 0 ? 0.9 : 1.1;
                svg.call(zoom.scaleBy, scale);
            }
        });
        
        return svg;
    }
    
    function getSvg() {
        return svg;
    }
    
    function getGroup() {
        return g;
    }
    
    function getZoom() {
        return zoom;
    }
    
    function getCurrentTransform() {
        return d3.zoomTransform(svg.node());
    }
    
    return {
        init,
        getSvg,
        getGroup,
        getZoom,
        getCurrentTransform
    };
})();