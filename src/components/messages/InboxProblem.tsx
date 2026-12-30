import InfoPage from '@/components/site/InfoPage';

export default function InboxProblem({ message }: { message: string }) {
  return (
    <InfoPage title="Inbox">
      <p>{message}</p>
    </InfoPage>
  );
}
