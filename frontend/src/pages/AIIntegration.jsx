import Layout, { PageHeader } from '../components/Layout'
import NewsList from '../components/NewsList'
import ChatWidget from '../components/ChatWidget'

function AIIntegration() {
  return (
    <Layout title="AI Integration">
      <PageHeader kicker="Built with Claude" title="AI Integration">
        Here's a list of AI articles from sources I pay attention to. Claude regularly updates
        the list with the latest information. I also integrated a chat assistant to ask about
        my background.
      </PageHeader>

      <section className="sec">
        <div className="wrap two">
          <div className="card">
            <h3>Latest AI news</h3>
            <NewsList />
          </div>
          <div className="card">
            <h3>Ask about me</h3>
            <ChatWidget />
          </div>
        </div>
      </section>
    </Layout>
  )
}

export default AIIntegration
