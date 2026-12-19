import { Table } from 'antd';
import { useNavigate } from 'react-router-dom';
import type { TeamHome } from '../../services/home';
import { toTitleCase } from '../../utils/format';

/** The team home's People tab: each person's open lines, escalations and overdue tasks, and their oldest
    untouched line, which opens it.

    <PeopleTable people={data.people} /> */
export interface PeopleTableProps {
  people: TeamHome['people'];
}

export default function PeopleTable({ people }: PeopleTableProps) {
  const navigate = useNavigate();
  return (
    <Table
      className="line-table-wrap"
      size="middle"
      rowKey={(p) => p.user.id}
      pagination={false}
      dataSource={people}
      columns={[
        {
          title: 'Person',
          render: (_, p) => <div className="font-medium">{p.user.name}</div>,
        },
        { title: 'Open lines', dataIndex: 'openLines' },
        { title: 'Escalated', dataIndex: 'escalated' },
        { title: 'Overdue tasks', dataIndex: 'overdue' },
        {
          title: 'Oldest untouched line',
          render: (_, p) =>
            p.oldestUntouched ? (
              <button
                type="button"
                className="border-none bg-transparent p-0 text-primary-400 hover:underline"
                onClick={() =>
                  navigate(`/opportunities/${p.oldestUntouched!.id}`)
                }
              >
                {toTitleCase(p.oldestUntouched.accountName)} ·{' '}
                {p.oldestUntouched.daysQuiet} d quiet
              </button>
            ) : (
              '-'
            ),
        },
      ]}
    />
  );
}
