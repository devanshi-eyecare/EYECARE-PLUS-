/**
 * EYE CARE — Dynamic Product Media Component
 * 
 * Procedural 3D dummy viewer components have been removed.
 * Product detail pages and catalog grids now strictly display 
 * 100% authentic high-resolution 2D master product photography cards.
 */

(function(root) {
  'use strict';

  var noopViewer = {
    container: null,
    product: null,
    canvas: null,
    isRendering: false,
    pause: function() {},
    resume: function() {},
    destroy: function() {},
    setExploded: function() {},
    resetView: function() {},
    render: function() {}
  };

  root.initPdp3DViewer = function(container, product) {
    // 3D dummy viewer decommissioned in favor of 4K 2D master photography
    if (container) {
      container.innerHTML = '';
      container.style.display = 'none';
    }
    return noopViewer;
  };

  root.getPdp3DViewer = function() {
    return noopViewer;
  };

  root.pausePdp3DViewer = function() {};
  root.resumePdp3DViewer = function() {};

})(typeof window !== 'undefined' ? window : this);
