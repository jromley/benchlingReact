import Layout, { PageHeader } from '../components/Layout'

function NotFound() {
  return (
    <Layout title="Not found">
      <PageHeader kicker="404" title="Page not found">
        That page doesn't exist. <a href="/">Head back home</a>.
      </PageHeader>
    </Layout>
  )
}

export default NotFound
