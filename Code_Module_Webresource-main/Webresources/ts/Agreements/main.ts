namespace Agreement.Main {
  /**
   * Logical names used in the Agreement form.
   */
  const AGREEMENT_STATUS = 'statuscode';
  const AGREEMENT_ACTION = 'vtd_agreementaction';
  const START_DATE = 'vtd_startdate';
  const END_DATE = 'vtd_enddate';
  const AGREEMENT_STATE = 'statecode';
  const TERMINATION_DATE = 'vtd_terminateddate';
  const CUSTOMER = 'vtd_customerid';
  const CUSTOMER_EXPECTATION = 'vtd_customerexpectation';
  const NEW_AGREEMENT = 'vtd_newagreementid';
  const ADDITIONAL_REMARKS = 'vtd_additionalremarks';
  const TERMINATION_CAUSE = 'vtd_terminationcause';
  const AGREEMENT_UNIQUE_CODE = 'vtd_aguniquecode';

  /**
   * Form tab and section names.
   */
  const TAB_GENERAL = 'general';
  const SECTION_INFORMATION = 'general_tab_section_information';
  const SECTION_RENEW = 'general_tab_section_renewal';
  const SECTION_TERMINATE = 'general_tab_section_termination';

   /**
   * Field groups used for section visibility and required level logic.
   */
   const ACTIVATE_FIELDS = [
    END_DATE,
  ];

  const RENEW_FIELDS = [
    NEW_AGREEMENT,
    ADDITIONAL_REMARKS,
  ];

  const TERMINATE_FIELDS = [
    TERMINATION_CAUSE,
    TERMINATION_DATE,
  ];


  /**
   * Agreement Status values.
   */
  const AGREEMENT_STATUS_VALUES = {
    ACTIVE: 1,
    DRAFT: 953180002,
    PENDING: 483670001,
    TERMINATED: 2,
  };

  /**
   * Agreement Action values.
   */
  const AGREEMENT_ACTION_VALUES = {
    ACTIVATE: 953180002,
    RENEW: 953180000,
    TERMINATE: 953180001,
  };

  const AGREEMENT_STATE_VALUES = {
  ACTIVE: 0,
  INACTIVE: 1,
};

  const MINIMUM_DAYS = 90;
  const END_DATE_NOTIFICATION_ID = 'endDateMinimum90Days';
  const AGREEMENT_STATUS_NOTIFICATION_ID = 'agreementStatusNotification';

  let isConfirmedSave = false;

  /**
   * Handles the form onLoad event.
   *
   * @param executionContext - The Xrm execution context.
   */
  export function onLoad(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    const statusAttribute = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);
    const actionAttribute = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_ACTION);
    const startDateAttribute = formContext.getAttribute<Xrm.Attributes.DateAttribute>(START_DATE);
    const endDateAttribute = formContext.getAttribute<Xrm.Attributes.DateAttribute>(END_DATE);

    lockAgreementFieldsIfNeeded(formContext);
    validateMinimumDuration(formContext);
    showAgreementStatusNotification(formContext);
    setTerminationDateIfTerminated(formContext);
    toggleActionSectionsAndRequirements(formContext);

    if ((executionContext as any).getEventArgs().getDataLoadState() === 1) {
      statusAttribute?.addOnChange(onAgreementStatusChange);
      actionAttribute?.addOnChange(onAgreementActionChange);
      startDateAttribute?.addOnChange(onDateChange);
      endDateAttribute?.addOnChange(onDateChange);
    }
  }

  /**
   * Handles form OnSave.
   *
   * @param executionContext - The Xrm execution context.
   */
  export function onSave(executionContext: Xrm.Events.SaveEventContext): void {
  const formContext = executionContext.getFormContext();
  const eventArgs = executionContext.getEventArgs();
  const saveMode = eventArgs.getSaveMode();

  // Only show the 90-day confirmation when the user explicitly clicks Save.
  // Prevents the popup from appearing on Refresh, AutoSave, command bar actions,
  // BPF saves, activation button saves, and other programmatic saves.
  if (saveMode !== 1) {
    return;
  }

  if (shouldLockAgreement(formContext)) {
    return;
  }

  if (isConfirmedSave) {
    isConfirmedSave = false;
    return;
  }

  if (!isLessThanMinimumDuration(formContext)) {
    return;
  }

  eventArgs.preventDefault();

  Xrm.Navigation.openConfirmDialog({
    title: 'Confirm Save',
    text: 'The agreement total time is less than 90 days. Are you sure you want to save?',
    confirmButtonLabel: 'Yes',
    cancelButtonLabel: 'No',
  }).then((result) => {
    if (result.confirmed) {
      isConfirmedSave = true;

      formContext.data.save().then(
        function () {
          formContext.ui.close();
        },
        function (error) {
          Xrm.Navigation.openAlertDialog({
            text: error.message,
            title: 'Save Error',
          });
        }
      );
    }
  });
}

  /**
   * Handles changes to the Agreement Status field.
   *
   * @param executionContext - The Xrm execution context.
   */
  function onAgreementStatusChange(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    setTerminationDateIfTerminated(formContext);
    lockAgreementFieldsIfNeeded(formContext);
    validateMinimumDuration(formContext);
    showAgreementStatusNotification(formContext);
  }

    /**
   * Handles changes to the Agreement Action field.
   *
   * @param executionContext - The Xrm execution context.
   */
  function onAgreementActionChange(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    toggleActionSectionsAndRequirements(formContext);
  }

  /**
   * Handles changes to Start Date and End Date.
   *
   * @param executionContext - The Xrm execution context.
   */
  function onDateChange(executionContext: Xrm.Events.EventContext): void {
    const formContext = executionContext.getFormContext();
    validateMinimumDuration(formContext);
  }

  /**
   * Activates the Agreement approval flow by setting:
   * - Agreement Action = Activate
   * - Agreement Status = Pending
   *
   * @param primaryControl - The form context passed from the command bar.
   */
  export function activateAgreement(primaryControl: Xrm.FormContext): void {
  const statusAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);
  const actionAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_ACTION);
  const stateAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATE);

  if (!statusAttribute || !actionAttribute || !stateAttribute) {
    Xrm.Navigation.openAlertDialog({
      text: 'The required Agreement fields could not be found on the form.',
      title: 'Error',
    });
    return;
  }

  if (statusAttribute.getValue() !== AGREEMENT_STATUS_VALUES.DRAFT) {
    return;
  }

  actionAttribute.setValue(AGREEMENT_ACTION_VALUES.ACTIVATE);
  statusAttribute.setValue(AGREEMENT_STATUS_VALUES.PENDING);
  stateAttribute.setValue(AGREEMENT_STATE_VALUES.ACTIVE);

  actionAttribute.fireOnChange();
  statusAttribute.fireOnChange();
  stateAttribute.fireOnChange();

  primaryControl.data.save({ saveMode: 70 }).then(
    function () {
      primaryControl.data.refresh(false);
    },
    function (error) {
      Xrm.Navigation.openAlertDialog({
        text: error.message,
        title: 'Save Error',
      });
    }
  );
}

    /**
   * Controls whether the Activate button should be visible/enabled.
   *
   * @param primaryControl - The form context passed from the command bar.
   * @returns True when the Agreement is in Draft.
   */
  export function canActivateAgreement(primaryControl: Xrm.FormContext): boolean {
    const statusAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);

    if (!statusAttribute) {
      return false;
    }

    return statusAttribute.getValue() === AGREEMENT_STATUS_VALUES.DRAFT;
  }


  /**
   * Reverts the Agreement back to Draft.
   * This function is intended to be called from a command bar button.
   *
   * @param primaryControl - The form context passed from the command bar.
   */
  export function revertToDraft(primaryControl: Xrm.FormContext): void {
    const statusAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);

    if (!statusAttribute) {
      Xrm.Navigation.openAlertDialog({
        text: 'The Agreement Status field could not be found on the form.',
        title: 'Error',
      });
      return;
    }

    if (statusAttribute.getValue() === AGREEMENT_STATUS_VALUES.DRAFT) {
      return;
    }

    statusAttribute.setValue(AGREEMENT_STATUS_VALUES.DRAFT);
    statusAttribute.fireOnChange();

    primaryControl.data.save().then(
      function () {
        primaryControl.data.refresh(false);
      },
      function (error) {
        Xrm.Navigation.openAlertDialog({
          text: error.message,
          title: 'Save Error',
        });
      }
    );
  }

  /**
   * Controls whether the Return to Draft button should be visible/enabled.
   *
   * @param primaryControl - The form context passed from the command bar.
   * @returns True when the Agreement is Active.
   */
  export function canRevertToDraft(primaryControl: Xrm.FormContext): boolean {
    const statusAttribute = primaryControl.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);

    if (!statusAttribute) {
      return false;
    }

    return statusAttribute.getValue() === AGREEMENT_STATUS_VALUES.ACTIVE;
  }

function shouldLockAgreement(formContext: Xrm.FormContext): boolean {
    const status = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS)?.getValue();
    const state = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATE)?.getValue();

    return (
      state === AGREEMENT_STATE_VALUES.INACTIVE ||
      status === AGREEMENT_STATUS_VALUES.ACTIVE ||
      status === AGREEMENT_STATUS_VALUES.PENDING ||
      status === AGREEMENT_STATUS_VALUES.TERMINATED
    );
  }


  /**
   * Locks all editable controls when the Agreement is Pending or Active,
   * except the Agreement Status field itself.
   *
   * @param formContext - The form context.
   */
function lockAgreementFieldsIfNeeded(formContext: Xrm.FormContext): void {
    const shouldLock = shouldLockAgreement(formContext);

    formContext.ui.controls.forEach((control) => {
      if (!isStandardEditableControl(control)) {
        return;
      }

      const attribute = control.getAttribute?.();

      if (!attribute) {
        return;
      }

      const attributeName = attribute.getName();

      if (attributeName === AGREEMENT_UNIQUE_CODE) {
        control.setDisabled(true);
        return;
      }

      if (attributeName !== AGREEMENT_STATUS) {
        control.setDisabled(shouldLock);
      }
    });

    const statusAttribute = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS);
    statusAttribute?.controls.forEach((control) => {
      control.setDisabled(true);
    });
  }

  /**
   * Shows a form notification according to the Agreement status.
   *
   * @param formContext - The form context.
   */
  function showAgreementStatusNotification(formContext: Xrm.FormContext): void {
    const status = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS)?.getValue();

    formContext.ui.clearFormNotification(AGREEMENT_STATUS_NOTIFICATION_ID);

    if (status === AGREEMENT_STATUS_VALUES.PENDING) {
      formContext.ui.setFormNotification(
        'The Agreement activation request is pending approval.',
        'INFO',
        AGREEMENT_STATUS_NOTIFICATION_ID,
      );
      return;
    }

    if (status === AGREEMENT_STATUS_VALUES.ACTIVE) {
      formContext.ui.setFormNotification(
        'The Agreement has been successfully activated.',
        'INFO',
        AGREEMENT_STATUS_NOTIFICATION_ID,
      );
    }
  }

  /**
   * Validates whether End Date is at least 90 days after Start Date
   * and shows or clears the field notification accordingly.
   *
   * @param formContext - The form context.
   */
  function validateMinimumDuration(formContext: Xrm.FormContext): void {
    const endDateControl = formContext.getControl<Xrm.Controls.StandardControl>(END_DATE);

    if (!endDateControl) {
      return;
    }

    endDateControl.clearNotification(END_DATE_NOTIFICATION_ID);

    if (shouldLockAgreement(formContext)) {
      return;
    }

    if (!isLessThanMinimumDuration(formContext)) {
      return;
    }

    endDateControl.addNotification({
      messages: [`End Date should be at least ${MINIMUM_DAYS} days after Start Date.`],
      notificationLevel: 'RECOMMENDATION',
      uniqueId: END_DATE_NOTIFICATION_ID,
      actions: [
        {
          message: 'Apply Suggested Date',
          actions: [() => applySuggestedEndDate(formContext)],
        },
      ],
    });
  }

  /**
   * Applies the minimum valid End Date suggestion.
   *
   * @param formContext - The form context.
   */
  function applySuggestedEndDate(formContext: Xrm.FormContext): void {
    if (shouldLockAgreement(formContext)) {
      return;
    }

    const startDateAttribute = formContext.getAttribute<Xrm.Attributes.DateAttribute>(START_DATE);
    const endDateAttribute = formContext.getAttribute<Xrm.Attributes.DateAttribute>(END_DATE);

    const startDate = startDateAttribute?.getValue();

    if (!startDate || !endDateAttribute) {
      return;
    }

    const suggestedDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    suggestedDate.setDate(suggestedDate.getDate() + MINIMUM_DAYS);

    endDateAttribute.setValue(suggestedDate);
    endDateAttribute.fireOnChange();
  }

  /**
   * Returns true when the difference between Start Date and End Date
   * is less than the minimum required number of days.
   *
   * @param formContext - The form context.
   * @returns True if invalid, otherwise false.
   */
  function isLessThanMinimumDuration(formContext: Xrm.FormContext): boolean {
    const startDate = formContext.getAttribute<Xrm.Attributes.DateAttribute>(START_DATE)?.getValue();
    const endDate = formContext.getAttribute<Xrm.Attributes.DateAttribute>(END_DATE)?.getValue();

    if (!startDate || !endDate) {
      return false;
    }

    const start = normalizeDate(startDate);
    const end = normalizeDate(endDate);

    const diffInMilliseconds = end.getTime() - start.getTime();
    const diffInDays = diffInMilliseconds / (1000 * 60 * 60 * 24);

    return diffInDays < MINIMUM_DAYS;
  }

  function setTerminationDateIfTerminated(formContext: Xrm.FormContext): void {
  const status = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATUS)?.getValue();
  const state = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_STATE)?.getValue();
  const terminationDateAttribute = formContext.getAttribute<Xrm.Attributes.DateAttribute>(TERMINATION_DATE);

 
  if (!terminationDateAttribute) {
    return;
  }

  if (state === AGREEMENT_STATE_VALUES.INACTIVE) {
    return;
  }

  if (status !== AGREEMENT_STATUS_VALUES.TERMINATED) {
    return;
  }

  if (terminationDateAttribute.getValue()) {
    return;
  }

  terminationDateAttribute.setValue(new Date());
  terminationDateAttribute.fireOnChange();
}

    /**
   * Shows or hides Agreement sections and adjusts required levels
   * according to the selected Agreement Action.
   *
   * @param formContext - The form context.
   */
  function toggleActionSectionsAndRequirements(formContext: Xrm.FormContext): void {
    const action = formContext.getAttribute<Xrm.Attributes.OptionSetAttribute>(AGREEMENT_ACTION)?.getValue();
    const generalTab = formContext.ui.tabs.get(TAB_GENERAL);

    if (!generalTab) {
      return;
    }

    const informationSection = generalTab.sections.get(SECTION_INFORMATION);
    const renewSection = generalTab.sections.get(SECTION_RENEW);
    const terminateSection = generalTab.sections.get(SECTION_TERMINATE);

    informationSection?.setVisible(true);
    renewSection?.setVisible(action === AGREEMENT_ACTION_VALUES.RENEW);
    terminateSection?.setVisible(action === AGREEMENT_ACTION_VALUES.TERMINATE);

    setFieldsRequiredLevel(
      ACTIVATE_FIELDS,
      action === AGREEMENT_ACTION_VALUES.ACTIVATE ? 'required' : 'none',
      formContext,
    );

    setFieldsRequiredLevel(
      RENEW_FIELDS,
      action === AGREEMENT_ACTION_VALUES.RENEW ? 'required' : 'none',
      formContext,
    );

    setFieldsRequiredLevel(
      TERMINATE_FIELDS,
      action === AGREEMENT_ACTION_VALUES.TERMINATE ? 'required' : 'none',
      formContext,
    );
  }

  /**
   * Sets the required level for a list of fields.
   *
   * @param fieldNames - The logical names of the fields.
   * @param level - The required level to apply.
   * @param formContext - The form context.
   */
  function setFieldsRequiredLevel(
    fieldNames: string[],
    level: Xrm.Attributes.RequirementLevel,
    formContext: Xrm.FormContext,
  ): void {
    fieldNames.forEach((fieldName) => {
      const attribute = formContext.getAttribute(fieldName);
      attribute?.setRequiredLevel(level);
    });
  }

  /**
   * Normalizes a date by removing the time component.
   *
   * @param date - The original date.
   * @returns A normalized date.
   */
  function normalizeDate(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  /**
   * Checks whether a control supports setDisabled.
   *
   * @param control - The control to validate.
   * @returns True if the control is a standard editable control.
   */
  function isStandardEditableControl(
    control: Xrm.Controls.Control,
  ): control is Xrm.Controls.StandardControl {
    return typeof (control as Xrm.Controls.StandardControl).setDisabled === 'function';
  }
}