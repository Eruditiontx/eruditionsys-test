import { getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { buildDefectsMessages } from '../messages';
import UpdateDefectPage from './UpdateDefectPage';
import { LocaleCodeType } from '@/types/locale';
import { PriorityMessages } from '@/types/priority';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Defects' });
  return {
    title: `${t('update_defect')} | EruditionSys TCMS`,
    robots: { index: false, follow: false },
  };
}

export default function Page({
  params,
  searchParams,
}: {
  params: { projectId: string; defectId: string; locale: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const t = useTranslations('Defects');
  const priorityTranslation = useTranslations('Priority');
  const priorityMessages: PriorityMessages = {
    critical: priorityTranslation('critical'),
    high: priorityTranslation('high'),
    medium: priorityTranslation('medium'),
    low: priorityTranslation('low'),
  };

  return (
    <UpdateDefectPage
      projectId={params.projectId}
      defectId={params.defectId}
      locale={params.locale as LocaleCodeType}
      listQuery={searchParams}
      messages={buildDefectsMessages(t)}
      priorityMessages={priorityMessages}
    />
  );
}
