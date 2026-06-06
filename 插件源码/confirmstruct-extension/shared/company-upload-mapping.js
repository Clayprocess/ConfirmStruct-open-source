(() => {
  const SECTION_UPLOAD_ORDER = Object.freeze([
    's1',
    's2',
    's3',
    's4',
    's5',
    's6_1',
    's6_2',
    's7',
    's8',
    's9',
    's10',
    's11',
    's12',
    's13',
    's14',
    's15'
  ]);

  const COMPANY_UPLOAD_MAPPING = Object.freeze(Object.fromEntries(
    SECTION_UPLOAD_ORDER.map((sectionId, inputIndex) => [sectionId, inputIndex])
  ));

  globalThis.ConfirmStructUploadMapping = Object.freeze({
    REQUIRED_INPUT_COUNT: SECTION_UPLOAD_ORDER.length,
    SECTION_UPLOAD_ORDER,
    COMPANY_UPLOAD_MAPPING
  });
})();
