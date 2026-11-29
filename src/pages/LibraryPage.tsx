import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function LibraryPage() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col gap-4 px-6 py-10">
      <h1 className="font-ui text-[24px] font-semibold text-text">曲库</h1>
      <p className="font-ui text-[14px] text-muted">演示曲将在下一个里程碑加入。</p>
      <div>
        <Button variant="primary" onClick={() => navigate('/free')}>
          去自由练习
        </Button>
      </div>
    </div>
  )
}
