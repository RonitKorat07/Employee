function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] ${className}`}
    >
      {children}
    </div>
  )
}

export default Card
