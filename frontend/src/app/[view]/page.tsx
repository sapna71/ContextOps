import App from '../../App';

const views = ['overview', 'sources', 'knowledge', 'ask', 'impact', 'incidents', 'retrieval-lab', 'evaluation', 'graph', 'team', 'settings', 'connect', 'login', 'register', 'signup', 'forgot-password', 'reset-password'];
export const dynamicParams = false;

export function generateStaticParams() {
  return views.map(view => ({view}));
}

export default async function WorkspaceView({params}: {params: Promise<{view: string}>}) {
  const {view} = await params;
  return <App initialRoute={view}/>;
}