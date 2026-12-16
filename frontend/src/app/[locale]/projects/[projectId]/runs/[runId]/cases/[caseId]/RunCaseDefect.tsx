'use client';

import { useContext, useState } from 'react';
import { Button, Input, Radio, RadioGroup, Select, SelectItem, Textarea, addToast } from '@heroui/react';
import { TokenContext } from '@/utils/TokenProvider';
import { DefectRequestError, createDefect } from '@/utils/defectsControl';
import { logError } from '@/utils/errorHandler';
import {
  DefectType,
  DefectField,
  defaultDefect,
  defectAreas,
  defectEnvironments,
  defectMaxLengths,
  defectPriorities,
  defectSeverities,
  defectStatuses,
  defectTitleOfCase,
  getMissingDefectFields,
} from '@/utils/defect';
import type { CaseType } from '@/types/case';
import type { RunDetailMessages } from '@/types/run';
import type { PriorityMessages } from '@/types/priority';

type Props = {
  testCase: CaseType;
  messages: RunDetailMessages;
  priorityMessages: PriorityMessages;
};

/**
 * The "Create Defect" tab of a case in a run. Each submit adds a defect to the case through
 * POST /defects; the List Defects page finds them again. The title is not typed: it is
 * always the ID and title of the case.
 */
export default function RunCaseDefect({ testCase, messages, priorityMessages }: Props) {
  const context = useContext(TokenContext);
  const [defect, setDefect] = useState<DefectType>(defaultDefect);
  const [invalidFields, setInvalidFields] = useState<DefectField[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const defectTitle = defectTitleOfCase(testCase);
  const remainingCharacters = defectMaxLengths.defectSteps - defect.defectSteps.length;
  const isInvalid = (field: DefectField) => invalidFields.includes(field);

  const onChange = (field: DefectField, value: string) => {
    setDefect((current) => ({ ...current, [field]: value }));
    setInvalidFields((current) => current.filter((invalidField) => invalidField !== field));
  };

  const onRefresh = () => {
    setDefect(defaultDefect);
    setInvalidFields([]);
  };

  const onSubmit = async () => {
    const defectToSave = { ...defect, defectTitle };
    const missingFields = getMissingDefectFields(defectToSave);
    setInvalidFields(missingFields);
    if (missingFields.length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await createDefect(context.token.access_token, testCase.id, defectToSave);
      addToast({ title: 'Success', color: 'success', description: messages.defectSaved });
    } catch (error) {
      logError('Error saving defect', error);
      const status = error instanceof DefectRequestError ? error.status : 0;
      let description = messages.defectSaveFailed;
      if (status === 403) {
        description = messages.defectNotAllowed;
      } else if (status === 400 && !testCase.testCaseId) {
        // the backend takes no defect for a case until it has a test case ID
        description = messages.defectNeedsTestCaseId;
      }
      addToast({ title: 'Error', color: 'danger', description });
    } finally {
      setIsSubmitting(false);
    }
  };

  const areaLabels: Record<string, string> = {
    frontend: messages.areaFrontend,
    backend: messages.areaBackend,
    infrastructure: messages.areaInfrastructure,
    database: messages.areaDatabase,
    other: messages.areaOther,
  };
  const statusLabels: Record<string, string> = {
    Open: messages.statusOpen,
    Closed: messages.statusClosed,
    Pending: messages.statusPending,
  };
  const priorityLabels: Record<string, string> = {
    Critical: priorityMessages.critical,
    High: priorityMessages.high,
    Medium: priorityMessages.medium,
    Low: priorityMessages.low,
  };

  const renderInput = (id: string, field: 'reporter' | 'assignee' | 'buildVersion', placeholder: string) => (
    <Input
      id={id}
      size="sm"
      type="text"
      variant="bordered"
      aria-label={placeholder}
      placeholder={placeholder}
      isRequired
      maxLength={defectMaxLengths[field]}
      value={defect[field]}
      isInvalid={isInvalid(field)}
      onValueChange={(value) => onChange(field, value)}
    />
  );

  const renderSelect = (
    id: string,
    field: 'severity' | 'defectPriority' | 'status' | 'environment',
    placeholder: string,
    options: string[],
    labels?: Record<string, string>
  ) => (
    <Select
      id={id}
      size="sm"
      variant="bordered"
      aria-label={placeholder}
      placeholder={placeholder}
      isRequired
      selectedKeys={defect[field] ? [defect[field]] : []}
      isInvalid={isInvalid(field)}
      onSelectionChange={(newSelection) => {
        if (newSelection !== 'all' && newSelection.size !== 0) {
          onChange(field, String(Array.from(newSelection)[0]));
        }
      }}
    >
      {options.map((option) => (
        <SelectItem key={option}>{labels ? labels[option] : option}</SelectItem>
      ))}
    </Select>
  );

  return (
    <div className="flex flex-col gap-3 p-4 pb-24">
      {/* white in the dark theme; the light theme has a white background */}
      <p id="lblTitle" className="break-words font-bold text-foreground dark:text-white">
        {defectTitle}
      </p>

      <div>
        {/* no wrapping and no autosize: scrollbars appear in both directions when the text overflows */}
        <Textarea
          id="tbxSteps"
          size="sm"
          variant="bordered"
          aria-label={messages.stepsToReproduce}
          placeholder={messages.stepsToReproduce}
          isRequired
          disableAutosize
          wrap="off"
          cols={70}
          maxLength={defectMaxLengths.defectSteps}
          value={defect.defectSteps}
          isInvalid={isInvalid('defectSteps')}
          onValueChange={(value) => onChange('defectSteps', value)}
          classNames={{ input: 'min-h-60 whitespace-pre overflow-auto' }}
        />
        <p id="lblRemainingCharacters" className="mt-1 text-right text-small text-default-500">
          {messages.remainingCharacters}: {remainingCharacters}
        </p>
      </div>

      <RadioGroup
        id="btnGroup"
        size="sm"
        orientation="horizontal"
        aria-label={messages.area}
        value={defect.area}
        onValueChange={(value) => onChange('area', value)}
      >
        {defectAreas.map((area) => (
          <Radio key={area} id={`rbn${area.charAt(0).toUpperCase()}${area.slice(1)}`} value={area}>
            {areaLabels[area]}
          </Radio>
        ))}
      </RadioGroup>

      {renderSelect('lstSeverity', 'severity', messages.severity, defectSeverities)}
      {renderSelect('lstPriority', 'defectPriority', messages.priority, defectPriorities, priorityLabels)}
      {renderInput('ebxReporter', 'reporter', messages.reporter)}
      {renderInput('ebxAssignee', 'assignee', messages.assignee)}
      {renderInput('ebxBuildVersion', 'buildVersion', messages.buildVersion)}
      {renderSelect('lstStatus', 'status', messages.status, defectStatuses, statusLabels)}
      {renderSelect('lstEnvironment', 'environment', messages.environment, defectEnvironments)}

      {/* shown here and not as a toast: in this pane a toast covers the buttons below */}
      {invalidFields.length > 0 && (
        <p id="lblDefectError" role="alert" className="text-small text-danger">
          {messages.defectFieldsRequired}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button
          id="btnSubmit"
          size="sm"
          color="success"
          isLoading={isSubmitting}
          onPress={onSubmit}
          className="text-white"
        >
          {messages.submit}
        </Button>
        {/* black in both themes; the border keeps it visible on the dark background */}
        <Button id="btnRefresh" size="sm" onPress={onRefresh} className="border border-default-300 bg-black text-white">
          {messages.refresh}
        </Button>
      </div>
    </div>
  );
}
