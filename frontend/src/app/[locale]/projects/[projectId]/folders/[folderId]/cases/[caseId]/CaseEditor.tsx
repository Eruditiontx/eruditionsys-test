'use client';
import { useState, useEffect, useContext, ChangeEvent, DragEvent } from 'react';
import { Input, Textarea, Select, SelectItem, Button, Divider, Tooltip, addToast, Badge } from '@heroui/react';
import { Save, Plus, ArrowLeft, Circle } from 'lucide-react';
import CaseStepsEditor from './CaseStepsEditor';
import CaseAttachmentsEditor from './CaseAttachmentsEditor';
import { updateSteps } from './stepControl';
import { fetchCreateAttachments, fetchDownloadAttachment, fetchDeleteAttachment } from './attachmentControl';
import CaseTagsEditor from './CaseTagsEditor';
import CaseDefectEditor from './CaseDefectEditor';
import { fetchCase, updateCase, updateTestCaseId, CaseRequestError } from '@/utils/caseControl';
import { getTestCaseIdError, testCaseIdMaxLength } from '@/utils/testCaseId';
import { priorities, testTypes, templates } from '@/config/selection';
import { useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { useFormGuard } from '@/utils/formGuard';
import { CaseType, AttachmentType, CaseMessages, StepType } from '@/types/case';
import { PriorityMessages } from '@/types/priority';
import { TestTypeMessages } from '@/types/testType';
import { logError } from '@/utils/errorHandler';
import { updateCaseTags } from '@/utils/caseTagsControls';
import {
  DefectType,
  DefectField,
  defaultDefect,
  defectOfCase,
  getMissingDefectFields,
  withoutDefect,
} from '@/utils/defect';

const defaultTestCase = {
  id: 0,
  title: '',
  state: 0,
  priority: 0,
  type: 0,
  automationStatus: 0,
  description: '',
  template: 0,
  preConditions: '',
  expectedResults: '',
  folderId: 0,
  Steps: [],
  Attachments: [],
  isIncluded: false,
  runStatus: 0,
  Tags: [],
};

type Props = {
  projectId: string;
  folderId: string;
  caseId: string;
  messages: CaseMessages;
  testTypeMessages: TestTypeMessages;
  priorityMessages: PriorityMessages;
  locale: string;
};

export default function CaseEditor({
  projectId,
  folderId,
  caseId,
  messages,
  testTypeMessages,
  priorityMessages,
  locale,
}: Props) {
  const tokenContext = useContext(TokenContext);
  const [testCase, setTestCase] = useState<CaseType>(defaultTestCase);
  const [isTitleInvalid] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [idCounter, setIdCounter] = useState<number>(0);
  const [isDirty, setIsDirty] = useState(false);
  const [selectedTags, setSelectedTags] = useState<{ id: number; name: string }[]>([]);

  // The test case ID as stored on the server. While a case has none, the ID is
  // typed in freely and saved by Update. Once it has one, the box is locked and
  // only the "Edit ID" button unlocks and saves it.
  const [savedTestCaseId, setSavedTestCaseId] = useState<string | null>(null);
  const [isEditingId, setIsEditingId] = useState(false);
  const [isSavingId, setIsSavingId] = useState(false);
  const [testCaseIdError, setTestCaseIdError] = useState('');
  const isProjectDeveloper = tokenContext.isProjectDeveloper(Number(projectId));
  const isIdDirty = (testCase.testCaseId ?? '') !== (savedTestCaseId ?? '');
  const hasUnsavedChanges = isDirty || isIdDirty;

  // The "Create Defect" section. Its fields are locked until "Create Defect" is
  // pressed; while they are unlocked, Update saves the defect together with the case.
  const [defect, setDefect] = useState<DefectType>(defaultDefect);
  const [isDefectEnabled, setIsDefectEnabled] = useState(false);
  const [invalidDefectFields, setInvalidDefectFields] = useState<DefectField[]>([]);

  const router = useRouter();
  useFormGuard(hasUnsavedChanges, messages.areYouSureLeave);

  // the message for an ID that breaks the rules, or '' when it is valid
  const validateTestCaseId = () => {
    const errorMessages = {
      required: messages.testCaseIdRequired,
      noSpaces: messages.testCaseIdNoSpaces,
      tooLong: messages.testCaseIdTooLong,
      needsHyphen: messages.testCaseIdNeedsHyphen,
    };
    const error = getTestCaseIdError(testCase.testCaseId);
    return error ? errorMessages[error] : '';
  };

  const onEditIdClick = async () => {
    // first click unlocks the box, the second one saves the ID and locks it again
    if (!isEditingId) {
      setIsEditingId(true);
      return;
    }

    const invalidMessage = validateTestCaseId();
    if (invalidMessage) {
      setTestCaseIdError(invalidMessage);
      return;
    }

    const newTestCaseId = testCase.testCaseId as string;
    if (newTestCaseId === savedTestCaseId) {
      setIsEditingId(false);
      return;
    }

    setIsSavingId(true);
    try {
      await updateTestCaseId(tokenContext.token.access_token, Number(caseId), newTestCaseId);
      setSavedTestCaseId(newTestCaseId);
      setIsEditingId(false);
      setTestCaseIdError('');
      addToast({
        title: 'Success',
        color: 'success',
        description: messages.updatedTestCaseId,
      });
    } catch (error) {
      logError('Error updating test case ID', error);
      const isTaken = error instanceof CaseRequestError && error.status === 409;
      if (isTaken) {
        setTestCaseIdError(messages.testCaseIdTaken);
      }
      addToast({
        title: 'Error',
        description: isTaken ? messages.testCaseIdTaken : messages.errorUpdatingTestCase,
        color: 'danger',
      });
    } finally {
      setIsSavingId(false);
    }
  };

  const onPlusClick = async (newStepNo: number) => {
    if (!testCase.Steps) {
      return;
    }
    setIsDirty(true);
    const nextId = idCounter + 1;
    const newStep: StepType = {
      // hypothetical ID
      id: nextId,
      step: '',
      result: '',
      createdAt: new Date(),
      updatedAt: new Date(),
      caseSteps: {
        stepNo: newStepNo,
      },
      uid: `uid${nextId}`,
      editState: 'new',
    };

    const updatedSteps = testCase.Steps.map((step) => {
      if (step.caseSteps.stepNo >= newStepNo) {
        return {
          ...step,
          editState: step.editState === 'notChanged' ? 'changed' : step.editState,
          caseSteps: {
            ...step.caseSteps,
            stepNo: step.caseSteps.stepNo + 1,
          },
        };
      }
      return step;
    });

    updatedSteps.push(newStep);

    setTestCase({
      ...testCase,
      Steps: updatedSteps,
    });
    setIdCounter(nextId);
  };

  const onDeleteClick = async (stepId: number) => {
    setIsDirty(true);
    if (!testCase.Steps) {
      return;
    }
    // find deletedStep's stepNo

    const deletedStep = testCase.Steps.find((step) => step.id === stepId);
    if (!deletedStep) {
      return;
    }
    const deletedStepNo = deletedStep.caseSteps.stepNo;
    deletedStep.editState = 'deleted';

    const updatedSteps = testCase.Steps.map((step) => {
      if (step.caseSteps.stepNo > deletedStepNo) {
        return {
          ...step,
          editState: step.editState === 'notChanged' ? 'changed' : step.editState,
          caseSteps: {
            ...step.caseSteps,
            stepNo: step.caseSteps.stepNo - 1,
          },
        };
      }
      return step;
    });

    setTestCase({
      ...testCase,
      Steps: updatedSteps,
    });
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    if (event.dataTransfer) {
      const filesArray = Array.from(event.dataTransfer.files);
      handleFetchCreateAttachments(Number(caseId), filesArray);
    }
  };

  const handleInput = (event: ChangeEvent) => {
    if (event.target) {
      const input = event.target as HTMLInputElement;
      if (input.files) {
        const filesArray = Array.from(input.files);
        handleFetchCreateAttachments(Number(caseId), filesArray);
      }
    }
  };

  const handleFetchCreateAttachments = async (caseId: number, files: File[]) => {
    const newAttachments = await fetchCreateAttachments(tokenContext.token.access_token, caseId, files);

    if (newAttachments) {
      const newAttachmentsWithJoinTable = [];
      newAttachments.forEach((attachment: AttachmentType) => {
        attachment.caseAttachments = {
          createdAt: new Date(),
          updatedAt: new Date(),
          caseId: 0,
          attachmentId: attachment.id,
        };
        newAttachmentsWithJoinTable.push(attachment);
      });
      const updatedAttachments = testCase.Attachments;
      if (updatedAttachments) {
        updatedAttachments.push(...newAttachments);

        setTestCase({
          ...testCase,
          Attachments: updatedAttachments,
        });
      }
    }
  };

  const onAttachmentDelete = async (attachmentId: number) => {
    await fetchDeleteAttachment(tokenContext.token.access_token, attachmentId);
    if (testCase.Attachments) {
      const filteredAttachments = testCase.Attachments.filter((attachment) => attachment.id !== attachmentId);

      setTestCase({
        ...testCase,
        Attachments: filteredAttachments,
      });
    }
  };

  const onStepUpdate = (stepId: number, changeStep: StepType) => {
    if (changeStep.editState === 'notChanged') {
      changeStep.editState = 'changed';
    }

    if (!testCase.Steps) {
      return;
    }

    setTestCase({
      ...testCase,
      Steps: testCase.Steps.map((step) => {
        if (step.id === stepId) {
          return changeStep;
        } else {
          return step;
        }
      }),
    });
  };

  useEffect(() => {
    const fetchAndSetCase = async () => {
      if (!tokenContext.isSignedIn()) return;
      try {
        const data = await fetchCase(tokenContext.token.access_token, Number(caseId));
        data.Steps.forEach((step: StepType) => {
          step.editState = 'notChanged';
        });

        // set idCounter to the max step id to avoid id conflict for new steps
        // id is not reflected on database
        const maxStepId = data.Steps.reduce((maxId: number, step: StepType) => Math.max(maxId, step.id), 0);
        setIdCounter(maxStepId);
        setTestCase(data);
        setSavedTestCaseId(data.testCaseId ?? null);
        setDefect(defectOfCase(data));
        if (data.Tags) {
          setSelectedTags(Array.isArray(data.Tags) ? data.Tags : []);
        }
      } catch (error: unknown) {
        logError('Error fetching case data', error);
      }
    };
    fetchAndSetCase();
  }, [tokenContext, caseId]);

  return (
    <>
      <div className="border-b-1 dark:border-neutral-700 w-full p-3 flex items-center justify-between">
        <div className="flex items-center">
          <Tooltip content={messages.backToCases} placement="left">
            <Button
              isIconOnly
              size="sm"
              className="rounded-full bg-neutral-50 dark:bg-neutral-600"
              onPress={() => router.push(`/projects/${projectId}/folders/${folderId}/cases`, { locale: locale })}
            >
              <ArrowLeft size={16} />
            </Button>
          </Tooltip>
          <h3 className="font-bold ms-2">{testCase.title}</h3>
        </div>
        <div className="flex items-center">
          <Button
            startContent={
              <Badge isInvisible={!hasUnsavedChanges} color="danger" size="sm" content="" shape="circle">
                <Save size={16} />
              </Badge>
            }
            size="sm"
            isDisabled={!isProjectDeveloper}
            color="primary"
            isLoading={isUpdating}
            onPress={async () => {
              // a case cannot be saved without a test case ID; later changes go through "Edit ID"
              const isFirstTestCaseId = !savedTestCaseId;
              if (isFirstTestCaseId) {
                const invalidMessage = validateTestCaseId();
                if (invalidMessage) {
                  setTestCaseIdError(invalidMessage);
                  addToast({
                    title: 'Error',
                    description: invalidMessage,
                    color: 'danger',
                  });
                  return;
                }
              }

              if (isDefectEnabled) {
                const missingFields = getMissingDefectFields(defect);
                setInvalidDefectFields(missingFields);
                if (missingFields.length > 0) {
                  addToast({
                    title: 'Error',
                    description: messages.defectFieldsRequired,
                    color: 'danger',
                  });
                  return;
                }
              }

              setIsUpdating(true);
              try {
                // the defect is only written while its fields are unlocked
                const caseToSave = isDefectEnabled ? { ...testCase, ...defect } : withoutDefect(testCase);
                await updateCase(tokenContext.token.access_token, caseToSave);
                if (isDefectEnabled) {
                  setTestCase((current) => ({ ...current, ...defect }));
                  setIsDefectEnabled(false);
                }
                if (isFirstTestCaseId) {
                  setSavedTestCaseId(testCase.testCaseId as string);
                  setTestCaseIdError('');
                }
                if (testCase.Steps) {
                  await updateSteps(tokenContext.token.access_token, Number(caseId), testCase.Steps);
                }

                const tagIds = selectedTags.map((tag) => tag.id);
                await updateCaseTags(tokenContext.token.access_token, Number(caseId), tagIds, projectId);

                addToast({
                  title: 'Success',
                  color: 'success',
                  description: messages.updatedTestCase,
                });
                setIsDirty(false);
              } catch (error) {
                logError('Error updating test case', error);
                const isTaken = error instanceof CaseRequestError && error.status === 409;
                if (isTaken) {
                  setTestCaseIdError(messages.testCaseIdTaken);
                }
                addToast({
                  title: 'Error',
                  description: isTaken ? messages.testCaseIdTaken : messages.errorUpdatingTestCase,
                  color: 'danger',
                });
              } finally {
                setIsUpdating(false);
              }
            }}
          >
            {isUpdating ? messages.updating : messages.update}
          </Button>
        </div>
      </div>

      <div className="p-5">
        <h6 className="font-bold">{messages.basic}</h6>
        <Input
          size="sm"
          type="text"
          variant="bordered"
          label={messages.title}
          value={testCase.title}
          isInvalid={isTitleInvalid}
          errorMessage={isTitleInvalid ? messages.pleaseEnterTitle : ''}
          onChange={(e) => {
            setTestCase({ ...testCase, title: e.target.value });
          }}
          className="mt-3"
        />

        <Textarea
          size="sm"
          variant="bordered"
          label={messages.description}
          placeholder={messages.testCaseDescription}
          value={testCase.description}
          onValueChange={(changeValue) => {
            setTestCase({ ...testCase, description: changeValue });
          }}
          className="mt-3"
        />

        <div className="flex flex-wrap items-start gap-x-6">
          <div className="min-w-80">
            <CaseTagsEditor
              projectId={projectId}
              selectedTags={selectedTags}
              onChange={(tags) => {
                setSelectedTags(tags);
                setIsDirty(true);
              }}
              messages={messages}
            />
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2">
              <Input
                id="test-case-id"
                size="sm"
                type="text"
                variant="bordered"
                aria-label={messages.testCaseId}
                maxLength={testCaseIdMaxLength}
                value={testCase.testCaseId ?? ''}
                isDisabled={!isProjectDeveloper || (Boolean(savedTestCaseId) && !isEditingId)}
                isInvalid={Boolean(testCaseIdError)}
                onChange={(e) => {
                  setTestCase({ ...testCase, testCaseId: e.target.value });
                  setTestCaseIdError('');
                }}
                className="w-40"
              />
              <label htmlFor="test-case-id" className="text-sm whitespace-nowrap">
                {messages.testCaseId}
              </label>
              <Button
                size="sm"
                variant="bordered"
                isDisabled={!isProjectDeveloper || !savedTestCaseId}
                isLoading={isSavingId}
                onPress={onEditIdClick}
              >
                {messages.editId}
              </Button>
            </div>
            {testCaseIdError && <p className="mt-1 text-tiny text-danger">{testCaseIdError}</p>}
          </div>
        </div>

        <div>
          <Select
            size="sm"
            variant="bordered"
            selectedKeys={[priorities[testCase.priority].uid]}
            onSelectionChange={(newSelection) => {
              if (newSelection !== 'all' && newSelection.size !== 0) {
                const selectedUid = Array.from(newSelection)[0];
                const index = priorities.findIndex((priority) => priority.uid === selectedUid);
                setTestCase({ ...testCase, priority: index });
              }
            }}
            startContent={
              <Circle size={8} color={priorities[testCase.priority].color} fill={priorities[testCase.priority].color} />
            }
            label={messages.priority}
            className="mt-3 max-w-xs"
          >
            {priorities.map((priority) => (
              <SelectItem key={priority.uid}>{priorityMessages[priority.uid]}</SelectItem>
            ))}
          </Select>
        </div>

        <div>
          <Select
            size="sm"
            variant="bordered"
            selectedKeys={[testTypes[testCase.type].uid]}
            onSelectionChange={(newSelection) => {
              if (newSelection !== 'all' && newSelection.size !== 0) {
                const selectedUid = Array.from(newSelection)[0];
                const index = testTypes.findIndex((type) => type.uid === selectedUid);
                setTestCase({ ...testCase, type: index });
              }
            }}
            label={messages.type}
            className="mt-3 max-w-xs"
          >
            {testTypes.map((type) => (
              <SelectItem key={type.uid}>{testTypeMessages[type.uid]}</SelectItem>
            ))}
          </Select>
        </div>

        <div>
          <Select
            size="sm"
            variant="bordered"
            selectedKeys={[templates[testCase.template].uid]}
            onSelectionChange={(newSelection) => {
              if (newSelection !== 'all' && newSelection.size !== 0) {
                const selectedUid = Array.from(newSelection)[0];
                const index = templates.findIndex((template) => template.uid === selectedUid);
                setTestCase({ ...testCase, template: index });
              }
            }}
            label={messages.template}
            className="mt-3 max-w-xs"
          >
            {templates.map((template) => (
              <SelectItem key={template.uid}>{messages[template.uid]}</SelectItem>
            ))}
          </Select>
        </div>

        <Divider className="my-6" />
        {templates[testCase.template].uid === 'text' ? (
          <div>
            <h6 className="font-bold">{messages.testDetail}</h6>
            <div className="flex">
              <Textarea
                size="sm"
                variant="bordered"
                label={messages.preconditions}
                value={testCase.preConditions}
                onValueChange={(changeValue) => {
                  setTestCase({ ...testCase, preConditions: changeValue });
                }}
                className="mt-3 pe-1"
              />

              <Textarea
                size="sm"
                variant="bordered"
                label={messages.expectedResult}
                value={testCase.expectedResults}
                onValueChange={(changeValue) => {
                  setTestCase({ ...testCase, expectedResults: changeValue });
                }}
                className="mt-3 ps-1"
              />
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center mb-3">
              <h6 className="font-bold">{messages.steps}</h6>
              <Button
                startContent={<Plus size={16} />}
                size="sm"
                isDisabled={!tokenContext.isProjectDeveloper(Number(projectId))}
                color="primary"
                className="ms-3"
                onPress={() => onPlusClick(1)}
              >
                {messages.newStep}
              </Button>
            </div>
            {testCase.Steps && (
              <CaseStepsEditor
                isDisabled={!tokenContext.isProjectDeveloper(Number(projectId))}
                steps={testCase.Steps}
                onStepUpdate={onStepUpdate}
                onStepPlus={onPlusClick}
                onStepDelete={onDeleteClick}
                messages={messages}
              />
            )}
          </div>
        )}

        <Divider className="my-6" />
        <h6 className="font-bold">{messages.attachments}</h6>
        {testCase.Attachments && (
          <CaseAttachmentsEditor
            isDisabled={!tokenContext.isProjectDeveloper(Number(projectId))}
            attachments={testCase.Attachments}
            onAttachmentDownload={(attachmentId: number, downloadFileName: string) =>
              fetchDownloadAttachment(tokenContext.token.access_token, attachmentId, downloadFileName)
            }
            onAttachmentDelete={onAttachmentDelete}
            onFilesDrop={handleDrop}
            onFilesInput={handleInput}
            messages={messages}
          />
        )}

        <Divider className="my-6" />
        <h6 className="font-bold">{messages.createDefect}</h6>
        <CaseDefectEditor
          isDisabled={!isProjectDeveloper}
          isEnabled={isDefectEnabled}
          defect={defect}
          invalidFields={invalidDefectFields}
          onCreate={() => {
            setDefect(defaultDefect);
            setInvalidDefectFields([]);
            setIsDefectEnabled(true);
            setIsDirty(true);
          }}
          onRefresh={() => {
            setDefect(defaultDefect);
            setInvalidDefectFields([]);
          }}
          onChange={(field, value) => {
            setDefect((current) => ({ ...current, [field]: value }));
            setInvalidDefectFields((current) => current.filter((invalidField) => invalidField !== field));
            setIsDirty(true);
          }}
          messages={messages}
          priorityMessages={priorityMessages}
        />
      </div>
    </>
  );
}
