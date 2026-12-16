import { Button, Input, Radio, RadioGroup, Select, SelectItem, Textarea } from '@heroui/react';
import { CaseMessages } from '@/types/case';
import { PriorityMessages } from '@/types/priority';
import {
  DefectType,
  DefectField,
  defectAreas,
  defectEnvironments,
  defectMaxLengths,
  defectPriorities,
  defectSeverities,
  defectStatuses,
} from '@/utils/defect';

type Props = {
  // the user may not edit the case at all
  isDisabled: boolean;
  // "Create Defect" was pressed: the fields can be filled in and are saved by Update
  isEnabled: boolean;
  defect: DefectType;
  invalidFields: DefectField[];
  onCreate: () => void;
  onRefresh: () => void;
  onChange: (field: DefectField, value: string) => void;
  messages: CaseMessages;
  priorityMessages: PriorityMessages;
};

export default function CaseDefectEditor({
  isDisabled,
  isEnabled,
  defect,
  invalidFields,
  onCreate,
  onRefresh,
  onChange,
  messages,
  priorityMessages,
}: Props) {
  const areFieldsDisabled = isDisabled || !isEnabled;
  const isInvalid = (field: DefectField) => isEnabled && invalidFields.includes(field);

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
      isDisabled={areFieldsDisabled}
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
      isDisabled={areFieldsDisabled}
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
    <div>
      <div className="flex items-center gap-2 mt-3">
        <Button id="btnCreateDefect" size="sm" color="success" isDisabled={isDisabled} onPress={onCreate}>
          {messages.createDefect}
        </Button>
        <Input
          id="tbxDefectTitle"
          size="sm"
          type="text"
          variant="bordered"
          aria-label={messages.defectTitle}
          placeholder={messages.defectTitle}
          isRequired
          maxLength={defectMaxLengths.defectTitle}
          value={defect.defectTitle}
          isDisabled={areFieldsDisabled}
          isInvalid={isInvalid('defectTitle')}
          onValueChange={(value) => onChange('defectTitle', value)}
          className="grow"
        />
        {/* blue in both themes: the theme's primary color is black (light) or green (dark) */}
        <Button
          id="btnRefresh"
          size="sm"
          isDisabled={areFieldsDisabled}
          onPress={onRefresh}
          className="bg-blue-600 text-white"
        >
          {messages.refresh}
        </Button>
      </div>

      <div className="flex items-stretch gap-2 mt-3">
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
          isDisabled={areFieldsDisabled}
          isInvalid={isInvalid('defectSteps')}
          onValueChange={(value) => onChange('defectSteps', value)}
          className="grow"
          classNames={{
            inputWrapper: '!h-full',
            input: `!h-full min-h-60 whitespace-pre ${areFieldsDisabled ? 'overflow-hidden' : 'overflow-auto'}`,
          }}
        />
        <div className="flex flex-col gap-2 w-56 shrink-0">
          {renderSelect('lstSeverity', 'severity', messages.severity, defectSeverities)}
          {renderSelect('lstPriority', 'defectPriority', messages.priority, defectPriorities, priorityLabels)}
          {renderInput('ebxReporter', 'reporter', messages.reporter)}
          {renderInput('ebxAssignee', 'assignee', messages.assignee)}
          {renderInput('ebxBuildVersion', 'buildVersion', messages.buildVersion)}
          {renderSelect('lstStatus', 'status', messages.status, defectStatuses, statusLabels)}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3">
        <RadioGroup
          id="rdgArea"
          size="sm"
          orientation="horizontal"
          aria-label={messages.area}
          value={defect.area}
          isDisabled={areFieldsDisabled}
          onValueChange={(value) => onChange('area', value)}
        >
          {defectAreas.map((area) => (
            <Radio key={area} id={`rbn${area.charAt(0).toUpperCase()}${area.slice(1)}`} value={area}>
              {areaLabels[area]}
            </Radio>
          ))}
        </RadioGroup>
        <div className="w-56 shrink-0">
          {renderSelect('lstEnvironment', 'environment', messages.environment, defectEnvironments)}
        </div>
      </div>
    </div>
  );
}
