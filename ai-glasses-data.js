(function(root) {
  var products = [];
  if (typeof window !== 'undefined') {
    window.AI_GLASSES_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);