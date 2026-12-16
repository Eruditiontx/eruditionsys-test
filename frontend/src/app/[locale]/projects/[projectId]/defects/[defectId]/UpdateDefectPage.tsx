'use client';
import { useContext, useEffect, useState } from 'react';
import { Button, Input, Radio, RadioGroup, Select, SelectItem, Textarea, addToast } from '@heroui/react';
import { X } from 'lucide-react';
import { buildDefectLabels } from '../messages';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import {
  DefectRequestError,
  deleteDefect,
  fetchDefect,
  fetchDefectOptions,
  updateDefect,
} from '@/utils/defectsControl';
import { DefectField, DefectType, defectMaxLengths, defectOfCase, getMissingDefectFields } from '@/utils/defect';
import { buildDefectQuery, parseDefectQuery } from '@/utils/defectList';
import { DefectOptionsType, DefectsMessages } from '@/types/defect';
import { LocaleCodeType } from '@/types/locale';
import { PriorityMessages } from '@/types/priority';

type Props = {
  projectId: string;
  defectId: string;
  locale: LocaleCodeType;
  // the search of the List Defects page the user came from, shown again when this page closes
  listQuery: Record<string, string | string[] | undefined>;
  messages: DefectsMessages;
  priorityMessages: PriorityMessages;
};

const emptyOptions: DefectOptionsType = { area: [], priority: [], status: [], severity: [], environment: [] };
// how long "Record Deleted Successfully" stays on screen
const deletedToastTimeout = 3000;

export default function UpdateDefectPage({
  projectId,
  defectId,
  locale,
  listQuery,
  messages,
  priorityMessages,
}: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const labelOf = buildDefectLabels(messages, priorityMessages);

  const [defect, setDefect] = useState<DefectType | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [options, setOptions] = useState<DefectOptionsType>(emptyOptions);
  const [invalidFields, setInvalidFields] = useState<DefectField[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const canEdit = context.isProjectDeveloper(Number(projectId));
  const isInvalid = (field: DefectField) => invalidFields.includes(field);

  useEffect(() => {
    async function loadDefect() {
      if (!context.isSignedIn()) {
        return;
      }
      try {
        const [record, lists] = await Promise.all([
          fetchDefect(context.token.access_token, Number(defectId)),
          fetchDefectOptions(context.token.access_token),
        ]);
        setOptions(lists);
        setDefect(defectOfCase(record));
      } catch (error: unknown) {
        logError('Error fetching defect', error);
        setIsNotFound(true);
      }
    }

    loadDefect();
  }, [context, defectId]);

  // back to List Defects with the search it was showing; the list is read again from the database
  const backToList = () => {
    const search = parseDefectQuery(listQuery);
    const query = search ? buildDefectQuery(search) : '';
    router.push(`/projects/${projectId}/defects${query ? `?${query}` : ''}`, { locale });
  };

  const onChange = (field: DefectField, value: string) => {
    setDefect((current) => (current ? { ...current, [field]: value } : current));
    setInvalidFields((current) => current.filter((invalidField) => invalidField !== field));
  };

  const describeError = (error: unknown, fallback: string) =>
    error instanceof DefectRequestError && error.status === 403 ? messages.notAllowed : fallback;

  const onUpdate = async () => {
    if (!defect) {
      return;
    }
    const missingFields = getMissingDefectFields(defect);
    setInvalidFields(missingFields);
    if (missingFields.length > 0) {
      addToast({ title: 'Error', color: 'danger', description: messages.fieldsRequired });
      return;
    }

    setIsUpdating(true);
    try {
      await updateDefect(context.token.access_token, Number(defectId), defect);
      addToast({ title: 'Success', color: 'success', description: messages.defectUpdated });
    } catch (error: unknown) {
      logError('Error updating defect', error);
      addToast({ title: 'Error', color: 'danger', description: describeError(error, messages.updateFailed) });
    } finally {
      setIsUpdating(false);
    }
  };

  const onConfirmDelete = async () => {
    setIsDeleteDialogOpen(false);
    try {
      await deleteDefect(context.token.access_token, Number(defectId));
    } catch (error: unknown) {
      logError('Error deleting defect', error);
      addToast({ title: 'Error', color: 'danger', description: describeError(error, messages.deleteFailed) });
      return;
    }
    addToast({ title: messages.recordDeleted, color: 'success', timeout: deletedToastTimeout });
    backToList();
  };

  const header = (
    <div className="w-full p-3 flex items-center justify-between">
      <h3 className="font-bold">{messages.updateDefect}</h3>
      <Button id="btnClose" size="sm" isIconOnly variant="light" aria-label={messages.close} onPress={backToList}>
        <X size={16} />
      </Button>
    </div>
  );

  if (!defect) {
    return (
      <div className="container mx-auto max-w-3xl pt-6 px-6 flex-grow">
        {header}
        {isNotFound && (
          <p id="lblDefectNotFound" role="alert" className="p-3 text-default-500">
            {messages.defectNotFound}
          </p>
        )}
      </div>
    );
  }

  const renderInput = (id: string, field: 'reporter' | 'assignee' | 'buildVersion', label: string) => (
    <Input
      id={id}
      size="sm"
      type="text"
      variant="bordered"
      label={label}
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
    kind: keyof DefectOptionsType,
    label: string
  ) => {
    // a stored value that is no longer in the list stays visible and selected
    const values = options[kind].includes(defect[field]) ? options[kind] : [defect[field], ...options[kind]];
    return (
      <Select
        id={id}
        size="sm"
        variant="bordered"
        label={label}
        isRequired
        selectedKeys={defect[field] ? [defect[field]] : []}
        isInvalid={isInvalid(field)}
        onSelectionChange={(newSelection) => {
          if (newSelection !== 'all' && newSelection.size !== 0) {
            onChange(field, String(Array.from(newSelection)[0]));
          }
        }}
      >
        {values.filter(Boolean).map((option) => (
          <SelectItem key={option}>{labelOf(kind, option)}</SelectItem>
        ))}
      </Select>
    );
  };

  return (
    <div className="container mx-auto max-w-3xl pt-6 px-6 flex-grow">
      {header}

      <div className="flex flex-col gap-3 p-3">
        <Input
          id="tbxDefectTitle"
          size="sm"
          type="text"
          variant="bordered"
          label={messages.defectTitle}
          isRequired
          value={defect.defectTitle}
          isInvalid={isInvalid('defectTitle')}
          onValueChange={(value) => onChange('defectTitle', value)}
        />
        <Textarea
          id="tbxSteps"
          size="sm"
          variant="bordered"
          label={messages.stepsToReproduce}
          isRequired
          minRows={6}
          maxLength={defectMaxLengths.defectSteps}
          value={defect.defectSteps}
          isInvalid={isInvalid('defectSteps')}
          onValueChange={(value) => onChange('defectSteps', value)}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {renderSelect('lstSeverity', 'severity', 'severity', messages.severity)}
          {renderSelect('lstPriority', 'defectPriority', 'priority', messages.priority)}
          {renderInput('tbxReporter', 'reporter', messages.reporter)}
          {renderInput('tbxAssignee', 'assignee', messages.assignee)}
          {renderInput('tbxBuildVersion', 'buildVersion', messages.buildVersion)}
          {renderSelect('lstStatus', 'status', 'status', messages.status)}
          {renderSelect('lstEnvironment', 'environment', 'environment', messages.environment)}
        </div>
        <RadioGroup
          id="btnGroupArea"
          size="sm"
          orientation="horizontal"
          label={messages.area}
          value={defect.area}
          isInvalid={isInvalid('area')}
          onValueChange={(value) => onChange('area', value)}
        >
          {options.area.map((area) => (
            <Radio key={area} id={`rbn${area.charAt(0).toUpperCase()}${area.slice(1)}`} value={area}>
              {labelOf('area', area)}
            </Radio>
          ))}
        </RadioGroup>

        <div className="flex items-center gap-2 pt-2">
          <Button
            id="btnUpdate"
            size="sm"
            color="primary"
            isDisabled={!canEdit}
            isLoading={isUpdating}
            onPress={onUpdate}
          >
            {messages.update}
          </Button>
          <Button
            id="btnDelete"
            size="sm"
            color="danger"
            isDisabled={!canEdit}
            onPress={() => setIsDeleteDialogOpen(true)}
          >
            {messages.delete}
          </Button>
          <Button id="btnCancel" size="sm" variant="bordered" onPress={backToList}>
            {messages.cancel}
          </Button>
        </div>
      </div>

      {/* Cancel and X close the dialog and leave the record as it is */}
      <DeleteConfirmDialog
        isOpen={isDeleteDialogOpen}
        onCancel={() => setIsDeleteDialogOpen(false)}
        onConfirm={onConfirmDelete}
        closeText={messages.cancel}
        confirmText={messages.areYouSureDelete}
        deleteText={messages.delete}
        titleText={messages.continueDeletion}
      />
    </div>
  );
}
