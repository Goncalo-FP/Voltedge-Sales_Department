namespace ServiceRequest.Main {
  /**
   * Logical names used in the Service Request form.
   */
  const SERVICE_TYPE = 'vtd_servicetypeid';

  /**
   * Tab and section names.
   */
  const SERVICE_DETAILS_TAB = 'tab_service_details';
  const ORDER_SECTION = 'tab_service_details_section_order';
  const PLACEMENT_SECTION = 'tab_service_details_section_placement';
  const REVISION_SECTION = 'tab_service_details_section_revison';

  /**
   * Service Type record IDs.
   */
  const SERVICE_TYPE_IDS = {
    ORDER_DISPATCH: '0616e9d5-b922-f111-8341-6045bd0a5807',
    PLACEMENT: 'a6e58adc-b922-f111-8341-6045bd0a5807',
    REVISION: 'abe58adc-b922-f111-8341-6045bd0a5807',
  };

  /**
   * Fields grouped by service type section.
   */
  const ORDER_DISPATCH_FIELDS = [
    'vtd_estimated_shipment_date',
    'vtd_expected_date_of_delivery',
    'vtd_shipment_advisories',
  ];

  const PLACEMENT_FIELDS = [
    'vtd_startdate',
    'vtd_enddate',
    'vtd_placement_details',
  ];

  const REVISION_FIELDS = [
    'vtd_deviceid',
    'vtd_schedule_for',
    'vtd_details',
  ];

  /**
   * Handles the form onLoad event.
   *
   * @param executionContext - The Xrm execution context.
   */
  export function onLoad(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    const serviceTypeAttribute = formContext.getAttribute<Xrm.Attributes.LookupAttribute>(SERVICE_TYPE);

    handleServiceType(formContext);

    if ((executionContext as any).getEventArgs().getDataLoadState() === 1) {
      serviceTypeAttribute?.addOnChange(onServiceTypeChange);
    }
  }

  /**
   * Handles changes to the Service Type field.
   *
   * @param executionContext - The Xrm execution context.
   */
  function onServiceTypeChange(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    handleServiceType(formContext);
  }

  /**
   * Shows the relevant section and sets only its fields as required,
   * based on the selected Service Type.
   *
   * @param formContext - The form context.
   */
  function handleServiceType(formContext: Xrm.FormContext): void {
    const selectedServiceTypeId = getSelectedServiceTypeId(formContext);

    hideAllServiceTypeSections(formContext);
    hideServiceDetailsTab(formContext);
    clearAllServiceTypeRequiredLevels(formContext);

    if (!selectedServiceTypeId) {
      return;
    }

    if (selectedServiceTypeId === SERVICE_TYPE_IDS.ORDER_DISPATCH) {
      showSection(formContext, SERVICE_DETAILS_TAB, ORDER_SECTION);
      setFieldsRequired(formContext, ORDER_DISPATCH_FIELDS);
      return;
    }

    if (selectedServiceTypeId === SERVICE_TYPE_IDS.PLACEMENT) {
      showSection(formContext, SERVICE_DETAILS_TAB, PLACEMENT_SECTION);
      setFieldsRequired(formContext, PLACEMENT_FIELDS);
      return;
    }

    if (selectedServiceTypeId === SERVICE_TYPE_IDS.REVISION) {
      showSection(formContext, SERVICE_DETAILS_TAB, REVISION_SECTION);
      setFieldsRequired(formContext, REVISION_FIELDS);
    }
  }

  /**
   * Returns the selected Service Type record ID as lowercase without braces.
   *
   * @param formContext - The form context.
   * @returns The selected Service Type ID or null.
   */
  function getSelectedServiceTypeId(formContext: Xrm.FormContext): string | null {
    const serviceTypeValue = formContext.getAttribute<Xrm.Attributes.LookupAttribute>(SERVICE_TYPE)?.getValue();

    if (!serviceTypeValue || serviceTypeValue.length === 0) {
      return null;
    }

    return serviceTypeValue[0].id.replace(/[{}]/g, '').toLowerCase();
  }

  /**
   * Hides the Service Details tab.
   *
   * @param formContext - The form context.
   */
  function hideServiceDetailsTab(formContext: Xrm.FormContext): void {
    const tab = formContext.ui.tabs.get(SERVICE_DETAILS_TAB);
    tab?.setVisible(false);
  }

  /**
   * Hides all service type sections.
   *
   * @param formContext - The form context.
   */
  function hideAllServiceTypeSections(formContext: Xrm.FormContext): void {
    hideSection(formContext, SERVICE_DETAILS_TAB, ORDER_SECTION);
    hideSection(formContext, SERVICE_DETAILS_TAB, PLACEMENT_SECTION);
    hideSection(formContext, SERVICE_DETAILS_TAB, REVISION_SECTION);
  }

  /**
   * Clears the required level of all service type fields.
   *
   * @param formContext - The form context.
   */
  function clearAllServiceTypeRequiredLevels(formContext: Xrm.FormContext): void {
    setFieldsNotRequired(formContext, ORDER_DISPATCH_FIELDS);
    setFieldsNotRequired(formContext, PLACEMENT_FIELDS);
    setFieldsNotRequired(formContext, REVISION_FIELDS);
  }

  /**
   * Shows the specified section and ensures the parent tab is visible.
   *
   * @param formContext - The form context.
   * @param tabName - The tab name.
   * @param sectionName - The section name.
   */
  function showSection(formContext: Xrm.FormContext, tabName: string, sectionName: string): void {
    const tab = formContext.ui.tabs.get(tabName);
    const section = tab?.sections.get(sectionName);

    tab?.setVisible(true);
    section?.setVisible(true);
  }

  /**
   * Hides the specified section.
   *
   * @param formContext - The form context.
   * @param tabName - The tab name.
   * @param sectionName - The section name.
   */
  function hideSection(formContext: Xrm.FormContext, tabName: string, sectionName: string): void {
    const tab = formContext.ui.tabs.get(tabName);
    const section = tab?.sections.get(sectionName);

    section?.setVisible(false);
  }

  /**
   * Sets the required level to required for the provided fields.
   *
   * @param formContext - The form context.
   * @param fieldNames - The field logical names.
   */
  function setFieldsRequired(formContext: Xrm.FormContext, fieldNames: string[]): void {
    fieldNames.forEach((fieldName) => {
      formContext.getAttribute(fieldName)?.setRequiredLevel('required');
    });
  }

  /**
   * Sets the required level to none for the provided fields.
   *
   * @param formContext - The form context.
   * @param fieldNames - The field logical names.
   */
  function setFieldsNotRequired(formContext: Xrm.FormContext, fieldNames: string[]): void {
    fieldNames.forEach((fieldName) => {
      formContext.getAttribute(fieldName)?.setRequiredLevel('none');
    });
  }
}