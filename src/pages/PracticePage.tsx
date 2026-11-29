import { Link } from 'react-router-dom'

export function PracticePage() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4">
      <p className="font-ui text-[14px] text-muted">练习界面将在下一个里程碑加入。</p>
      <Link to="/" className="font-ui text-[13px] text-muted underline underline-offset-4 hover:text-text">
        返回曲库
      </Link>
    </div>
  )
}
