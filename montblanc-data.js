(function(root) {
  var products = [];
  root.MONTBLANC_PRODUCTS = products;
  root.MONT_BLANC_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);