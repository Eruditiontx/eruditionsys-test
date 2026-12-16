import { getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import ListDefectsPage from './ListDefectsPage';
import { buildDefectsMessages } from './messages';
import { LocaleCodeType } from '@/types/locale';
import { PriorityMessages } from '@/types/priority';

export async function generateMetadata({ params: { locale } }: { params: { locale: LocaleCodeType } }) {
  const t = await getTranslations({ locale, namespace: 'Defects' });
  return {
    title: `${t('list_defects')} | EruditionSys TCMS`,
    robots: { index: false, follow: false },
  };
}

export default function Page({
  params,
  searchParams,
}: {
  params: { projectId: string; locale: string };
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
    <ListDefectsPage
      projectId={params.projectId}
      locale={params.locale as LocaleCodeType}
      initialQuery={searchParams}
      messages={buildDefectsMessages(t)}
      priorityMessages={priorityMessages}
    />
  );
}
