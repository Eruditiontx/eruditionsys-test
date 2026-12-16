'use client';
import { useContext, useEffect, useState } from 'react';
import {
  Button,
  Input,
  Select,
  SelectItem,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  addToast,
} from '@heroui/react';
import { X } from 'lucide-react';
import { buildDefectLabels } from './messages';
import { Link, NextUiLinkClasses, useRouter } from '@/src/i18n/routing';
import { TokenContext } from '@/utils/TokenProvider';
import { logError } from '@/utils/errorHandler';
import { fetchDefectOptions, fetchDefects } from '@/utils/defectsControl';
import {
  DefectFilterName,
  DefectFilters,
  DefectSearch,
  buildDefectQuery,
  canSearch,
  defectFilterMaxLengths,
  digitsOnly,
  emptyDefectFilters,
  getPaginationState,
  getTargetPage,
  parseDefectQuery,
} from '@/utils/defectList';
import { DefectListType, DefectOptionsType, DefectsMessages } from '@/types/defect';
import { LocaleCodeType } from '@/types/locale';
import { PriorityMessages } from '@/types/priority';

type Props = {
  projectId: string;
  locale: LocaleCodeType;
  // the query string the page was opened with: a search to show again, for example after Update Defect
  initialQuery: Record<string, string | string[] | undefined>;
  messages: DefectsMessages;
  priorityMessages: PriorityMessages;
};

const emptyOptions: DefectOptionsType = { area: [], priority: [], status: [], severity: [], environment: [] };

export default function ListDefectsPage({ projectId, locale, initialQuery, messages, priorityMessages }: Props) {
  const context = useContext(TokenContext);
  const router = useRouter();
  const labelOf = buildDefectLabels(messages, priorityMessages);

  // what the controls show
  const [filters, setFilters] = useState<DefectFilters>(
    () => parseDefectQuery(initialQuery)?.filters ?? emptyDefectFilters
  );
  // the search whose results the table shows; null before a search and after Reset
  const [search, setSearch] = useState<DefectSearch | null>(() => parseDefectQuery(initialQuery));
  const [result, setResult] = useState<DefectListType | null>(null);
  const [options, setOptions] = useState<DefectOptionsType>(emptyOptions);

  const listPath = `/projects/${projectId}/defects`;
  const isSearchEnabled = canSearch(filters);

  // the dropdown lists come from the database each time the page is displayed
  useEffect(() => {
    async function loadOptions() {
      if (!context.isSignedIn()) {
        return;
      }
      try {
        setOptions(await fetchDefectOptions(context.token.access_token));
      } catch (error: unknown) {
        logError('Error fetching defect options', error);
      }
    }

    loadOptions();
  }, [context]);

  useEffect(() => {
    let isCurrent = true;

    async function runSearch() {
      if (!search) {
        setResult(null);
        return;
      }
      if (!context.isSignedIn()) {
        return;
      }
      try {
        const data = await fetchDefects(context.token.access_token, Number(projectId), search);
        if (isCurrent) {
          setResult(data);
        }
      } catch (error: unknown) {
        logError('Error fetching defects', error);
        if (isCurrent) {
          setResult(null);
          addToast({ title: 'Error', color: 'danger', description: messages.searchFailed });
        }
      }
    }

    runSearch();
    return () => {
      isCurrent = false;
    };
  }, [context, projectId, search, messages.searchFailed]);

  // The search is kept in the address, so that the same results are shown again
  // when the user comes back from the Update Defect page.
  const showSearch = (nextSearch: DefectSearch | null) => {
    setSearch(nextSearch);
    const query = nextSearch ? buildDefectQuery(nextSearch) : '';
    router.replace(query ? `${listPath}?${query}` : listPath, { locale });
  };

  const onSearch = () => {
    if (isSearchEnabled) {
      showSearch({ filters: { ...filters }, page: 1 });
    }
  };

  const onReset = () => {
    setFilters(emptyDefectFilters);
    setResult(null);
    showSearch(null);
  };

  const onChange = (name: DefectFilterName, value: string) => {
    setFilters((current) => ({ ...current, [name]: value }));
  };

  // the page the backend returned: it moves a page past the end back to the last page
  const page = result?.page ?? 1;
  const total = result?.total ?? 0;
  const pagination = getPaginationState(page, total, result?.pageSize);
  const goTo = (button: 'first' | 'previous' | 'next' | 'last') => {
    if (search) {
      showSearch({ ...search, page: getTargetPage(button, page, total, result?.pageSize) });
    }
  };
  const resultQuery = search ? buildDefectQuery({ ...search, page }) : '';

  const renderNumberInput = (id: string, name: 'testCaseId' | 'defectId', placeholder: string, isRequired = false) => (
    <Input
      id={id}
      size="sm"
      type="text"
      inputMode="numeric"
      variant="bordered"
      aria-label={placeholder}
      placeholder={isRequired ? `${placeholder} *` : placeholder}
      isRequired={isRequired}
      maxLength={defectFilterMaxLengths[name]}
      value={filters[name]}
      onValueChange={(value) => onChange(name, digitsOnly(value, defectFilterMaxLengths[name]))}
    />
  );

  const renderTextInput = (id: string, name: 'buildVersion' | 'reporter' | 'assignee', placeholder: string) => (
    <Input
      id={id}
      size="sm"
      type="text"
      variant="bordered"
      aria-label={placeholder}
      placeholder={placeholder}
      maxLength={defectFilterMaxLengths[name]}
      value={filters[name]}
      onValueChange={(value) => onChange(name, value)}
    />
  );

  const renderSelect = (id: string, name: 'area' | 'priority' | 'status', placeholder: string) => (
    <Select
      id={id}
      size="sm"
      variant="bordered"
      aria-label={placeholder}
      placeholder={placeholder}
      selectionMode="single"
      selectedKeys={filters[name] ? [filters[name]] : []}
      onSelectionChange={(newSelection) => {
        // choosing the selected item again clears the dropdown
        onChange(name, newSelection === 'all' || newSelection.size === 0 ? '' : String(Array.from(newSelection)[0]));
      }}
    >
      {options[name].map((option) => (
        <SelectItem key={option}>{labelOf(name, option)}</SelectItem>
      ))}
    </Select>
  );

  const renderPageButton = (id: string, text: string, label: string, isEnabled: boolean, onPress: () => void) => (
    <Button id={id} size="sm" variant="bordered" aria-label={label} isDisabled={!isEnabled} onPress={onPress}>
      {text}
    </Button>
  );

  const columns = [
    { uid: 'caseId', name: messages.testCaseId },
    { uid: 'id', name: messages.defectId },
    { uid: 'caseTitle', name: messages.testCaseTitle },
    { uid: 'defectTitle', name: messages.defectTitle },
    { uid: 'reporter', name: messages.reporter },
    { uid: 'assignee', name: messages.assignee },
    { uid: 'status', name: messages.status },
  ];

  return (
    <div className="container mx-auto max-w-5xl pt-6 px-6 flex-grow">
      <div className="w-full p-3 flex items-center justify-between">
        <h3 className="font-bold">{messages.listDefects}</h3>
        <Button id="btnClose" size="sm" isIconOnly variant="light" aria-label={messages.close} onPress={router.back}>
          <X size={16} />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
        {renderNumberInput('tbxTestCaseId', 'testCaseId', messages.testCaseId, true)}
        {renderNumberInput('tbxDefectId', 'defectId', messages.defectId)}
        {renderSelect('lstArea', 'area', messages.area)}
        {renderTextInput('tbxBuildVersion', 'buildVersion', messages.buildVersion)}
        {renderSelect('lstPriority', 'priority', messages.priority)}
        {renderTextInput('tbxReporter', 'reporter', messages.reporter)}
        {renderTextInput('tbxAssignee', 'assignee', messages.assignee)}
        {renderSelect('lstStatus', 'status', messages.status)}
      </div>

      <div className="flex items-center gap-2 px-3 pb-3">
        <Button id="btnSearch" size="sm" color="primary" isDisabled={!isSearchEnabled} onPress={onSearch}>
          {messages.search}
        </Button>
        <Button id="btnReset" size="sm" variant="bordered" isDisabled={!isSearchEnabled} onPress={onReset}>
          {messages.reset}
        </Button>
      </div>

      <Table id="tblDefects" isCompact aria-label={messages.listDefects}>
        <TableHeader columns={columns}>
          {(column) => (
            <TableColumn key={column.uid} align="start">
              {column.name}
            </TableColumn>
          )}
        </TableHeader>
        {/* the message is for a search without results, not for the page before a search */}
        <TableBody emptyContent={result ? messages.noRecordsFound : ' '} items={result?.defects ?? []}>
          {(defect) => (
            <TableRow key={defect.id}>
              <TableCell>{defect.caseId}</TableCell>
              <TableCell>{defect.id}</TableCell>
              <TableCell>
                <Link
                  href={`${listPath}/${defect.id}${resultQuery ? `?${resultQuery}` : ''}`}
                  locale={locale}
                  className={NextUiLinkClasses}
                >
                  {defect.caseTitle}
                </Link>
              </TableCell>
              <TableCell>
                {/* a title has no maximum length: one line in the table, the whole text on hover */}
                <span className="block max-w-64 truncate" title={defect.defectTitle}>
                  {defect.defectTitle}
                </span>
              </TableCell>
              <TableCell>{defect.reporter}</TableCell>
              <TableCell>{defect.assignee}</TableCell>
              <TableCell>{labelOf('status', defect.status)}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-center gap-2 p-3">
        {renderPageButton('btnFirstPage', '<<', messages.firstPage, pagination.canGoBack, () => goTo('first'))}
        {renderPageButton('btnPreviousPage', '<', messages.previousPage, pagination.canGoBack, () => goTo('previous'))}
        <span id="lblPage" className="px-2 text-small text-default-500">
          {result ? `${page} / ${pagination.lastPage}` : ''}
        </span>
        {renderPageButton('btnNextPage', '>', messages.nextPage, pagination.canGoForward, () => goTo('next'))}
        {renderPageButton('btnLastPage', '>>', messages.lastPage, pagination.canGoForward, () => goTo('last'))}
      </div>
    </div>
  );
}
