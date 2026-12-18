import { Select } from 'antd';
import LineTable from '../../components/LineTable';
import PageHeader from '../../components/PageHeader';
import { SearchField } from '../../components/SearchField';
import HomeTabs from '../Home/HomeTabs';
import { useOpportunityList } from './listOperations';

/**
 * Opportunities (prototype v75): one row per opportunity, and an opportunity is one
 * product for one company. Scoped by the view switch; latest created first, or oldest first.
 */
export default function OpportunitiesPage() {
  const op = useOpportunityList();
  return (
    <>
      <PageHeader
        title="Opportunities"
        subtitle={
          op.scope === 'team'
            ? 'Every opportunity your team owns. One opportunity is one product.'
            : 'Every opportunity you own. One opportunity is one product.'
        }
        showScope
      />
      {/* Two levels, as on Home: the status set (Selling, Post-purchase, Issued...) as tabs on top. Under them an
          open stack like Home's "renewals need you now", 12px in and 24px top and bottom: the search, full width;
          stage, product and sort on the right; then the table. No divider: one only follows a section's title and
          body, and this stack has neither. */}
      <HomeTabs
        value={op.pill}
        onChange={op.setPill}
        tabs={op.pills.map((p) => ({ key: p.value, label: p.label }))}
      >
        <section className="flex flex-col gap-3 px-3 py-6">
          <SearchField
            placeholder="Account, product or opportunity id"
            onSearch={op.setQ}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
              <Select
                allowClear
                placeholder="Any stage"
                className="w-48"
                value={op.stage}
                onChange={op.setStage}
                options={op.stageOptions}
              />
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Any product"
                className="w-48"
                value={op.productId}
                onChange={op.setProductId}
                options={op.productOptions}
              />
              <Select
                className="w-36"
                value={op.sort}
                onChange={op.setSort}
                options={op.sortOptions}
                aria-label="Sort"
              />
            </div>
          </div>
          <LineTable
            lines={op.rows}
            loading={op.loading}
            columns={[
              'priority',
              'product',
              'account',
              'stage',
              'status',
              'waiting',
              'owner',
              'created',
              'days',
            ]}
            emptyTitle="No opportunities match"
          />
        </section>
      </HomeTabs>
    </>
  );
}
