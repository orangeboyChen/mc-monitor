import MainClientPage from '@/app/main-client-page'
import getMinecraftInfo from '@/app/action'

// The dashboard fetches live player status and release information at request time.
export const dynamic = 'force-dynamic'
export const revalidate = 0

const Home = async () => {
    const flags = {
        hasExporter: Boolean(process.env.MC_EXPORTER_URL),
        hasMod: Boolean(process.env.MOD_METRICS_URL),
        hasProm: Boolean(process.env.PROM_URL),
    }
    const data = await getMinecraftInfo()
    return <MainClientPage initMinecraftInfo={data} flags={flags} />
}

export default Home
