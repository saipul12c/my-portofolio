const CommunityStatistics = ({ statistics, loading }) => {
  const items = [
    {
      label: 'Komunitas',
      value:
        typeof statistics?.totalCommunities === 'number'
          ? statistics.totalCommunities.toLocaleString('id-ID')
          : '0',
    },
    {
      label: 'Aktif',
      value:
        typeof statistics?.activeCommunities === 'number'
          ? statistics.activeCommunities.toLocaleString('id-ID')
          : '0',
    },
    {
      label: 'Total Anggota',
      value:
        typeof statistics?.totalMembers === 'number'
          ? statistics.totalMembers.toLocaleString('id-ID')
          : '0',
    },
    {
      label: 'Kategori',
      value: Array.isArray(statistics?.categories)
        ? statistics.categories.length.toLocaleString('id-ID')
        : '0',
    },
  ];

  return (
    <dl
      className="grid grid-cols-2 sm:grid-cols-4 border-t border-[var(--theme-border)] sm:border-t-0 sm:border-l sm:pl-6 gap-x-6 gap-y-4 pt-4 sm:pt-0 shrink-0"
      aria-label="Ringkasan direktori komunitas"
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-medium text-[var(--theme-text-muted)] truncate">
            {item.label}
          </dt>
          <dd className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-[var(--theme-text)] tabular-nums">
            {loading ? (
              <span className="inline-block h-7 w-12 rounded bg-[var(--theme-surface-hover)] animate-pulse" aria-hidden="true" />
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default CommunityStatistics;
