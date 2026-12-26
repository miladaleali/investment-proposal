(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KaissaCarSectionData = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  return {
    estimated: {
      economic: [
        false, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, true, false, true, false, true, false,
        true, false, false, false, false, false, false, true, true, false
      ],
      domestic_mid: [
        false, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, true, false, true, false, true, false,
        true, false, false, false, false, false, false, true, true, false
      ],
      montage_suv: [
        false, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, false, false, true, false, true, false, true, false,
        true, false, false, false, false, false, false, true, true, false
      ],
      imported: [
        false, false, false, false, false, false, false, false, false, false,
        false, false, false, false, false, false, false, false, false, false,
        true, false, true, false, true, true, true, false, false, true,
        false, true, true, false, false, false, true, false, true, false,
        true, false, false, false, true, false, true, false, true, false,
        true, false, false, false, false, false, false, true, true, false
      ]
    },
  };
});
