
function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>
        <Icon size={21} />
      </div>

      <p className="stat-title">{title}</p>
      <h2>{value}</h2>
      <span className="stat-description">
        {description}
      </span>
    </div>
  );
}

export default StatCard;
