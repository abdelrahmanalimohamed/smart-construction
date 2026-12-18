// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../src/App';

afterEach(cleanup);
const nav = (re: RegExp) => fireEvent.click(screen.getAllByRole('button', { name: re })[0]);
const set = (id: string, v: string) => fireEvent.change(document.getElementById(id) as HTMLElement, { target: { value: v } });

test('all 7 create pages render', () => {
  render(<App />);
  for (const label of ['New PR', 'New RFQ', 'New PO', 'New supplier', 'New material', 'New project', 'New WBS element']) {
    nav(new RegExp(`^\\+ ${label}$`)); // dashboard quick actions
    expect(document.querySelector('form, .actions')).not.toBeNull();
    nav(/Dashboard/);
  }
});

test('supplier validation + creation shows in list', () => {
  render(<App />);
  nav(/^\+ New supplier$/);
  fireEvent.click(screen.getByRole('button', { name: 'Create supplier' }));
  expect(screen.getAllByText('Required').length).toBeGreaterThan(0);
  set('name', 'Delta Steel Trading'); set('city', 'Cairo'); set('email', 'bad');
  fireEvent.click(screen.getByRole('button', { name: 'Create supplier' }));
  expect(screen.getByText('A supplier with this name already exists')).toBeTruthy();
  expect(screen.getByText('Invalid email address')).toBeTruthy();
  set('name', 'Sinai Ready Mix'); set('email', 'sales@sinai.example'); set('status', 'Approved');
  fireEvent.click(screen.getByRole('button', { name: 'Create supplier' }));
  expect(screen.getByText('Sinai Ready Mix')).toBeTruthy();
  expect(screen.getByText(/Supplier S-007 created/)).toBeTruthy();
});

test('WBS rules and project end date', () => {
  render(<App />);
  nav(/^\+ New WBS element$/);
  set('project', 'P-001'); set('parent', '1.1.1'); set('code', '1.1.1.1'); set('name', 'x'); set('budget', '10');
  fireEvent.click(screen.getByRole('button', { name: 'Add WBS element' }));
  expect(screen.getByText(/Parent has its own budget/)).toBeTruthy();
  set('parent', '1.2'); set('code', '1.3.1');
  fireEvent.click(screen.getByRole('button', { name: 'Add WBS element' }));
  expect(screen.getByText(/Must be a direct child of 1.2/)).toBeTruthy();
  set('code', '1.2.2'); set('name', 'Beams'); 
  fireEvent.click(screen.getByRole('button', { name: 'Add WBS element' }));
  expect(screen.getByText('Beams')).toBeTruthy();
});

test('PO: validation, creation, advance workflow', () => {
  render(<App />);
  nav(/^\+ New PO$/);
  fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
  expect(screen.getByText('Select a supplier')).toBeTruthy();
  expect(screen.getByText('Select a material')).toBeTruthy();
  set('project', 'P-001'); set('party', 'Delta Steel Trading'); set('date', '2099-01-01');
  const mat = (document.getElementById('m1') as HTMLSelectElement).options[1].value;
  set('m1', mat); set('w1', '1.1.1'); set('q1', '10');
  fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
  expect(screen.getByText(/PO-2026-000008 created as Pending Approval/)).toBeTruthy();
  const row = screen.getByText('PO-2026-000008').closest('tr') as HTMLElement;
  expect(within(row).getByText('Pending Approval')).toBeTruthy();
  expect(within(row).getByText('$6,900')).toBeTruthy(); // 10 t x $690 auto-filled price
  fireEvent.click(row);
  fireEvent.click(screen.getByRole('button', { name: /Move to “Approved”/ }));
  expect(within(screen.getByText('PO-2026-000008').closest('tr') as HTMLElement).getByText('Approved')).toBeTruthy();
});

test('PR + RFQ + material creation', () => {
  render(<App />);
  nav(/^\+ New material$/);
  set('nameEn', 'Plain Steel Dia.12mm'); set('nameAr', 'حديد أملس ق12مم'); set('category', 'Metals & Steel Works'); set('mg3', '123'); set('uom', 'TO');
  fireEvent.click(screen.getByRole('button', { name: 'Add material' }));
  expect(screen.getByText('Must be exactly 8 digits')).toBeTruthy();
  set('mg3', '10101001');
  fireEvent.click(screen.getByRole('button', { name: 'Add material' }));
  expect(screen.getByText('M001-10101001-000001')).toBeTruthy();
  nav(/Dashboard/); nav(/^\+ New RFQ$/);
  fireEvent.click(screen.getByRole('button', { name: 'Issue RFQ' }));
  expect(screen.getByText('Invite at least one supplier')).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Delta Steel Trading/)); set('project', 'P-001'); set('date', '2099-01-01');
  set('m1', 'M001-10101001-000001'); set('w1', '1.1.1'); set('q1', '5');
  fireEvent.click(screen.getByRole('button', { name: 'Issue RFQ' }));
  expect(screen.getByText(/RFQ-2026-000005 created as Issued/)).toBeTruthy();
});

test('WBS tree: collapse, drill-down, import', () => {
  render(<App />);
  nav(/WBS & Budget/);
  expect(screen.getByText('Foundation rebar')).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Collapse' })[0]); // collapse "1 Structure"
  expect(screen.queryByText('Foundation rebar')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
  fireEvent.click(screen.getByText('Foundation rebar'));
  expect(screen.getByText(/Purchase orders charged to 1.1.1/)).toBeTruthy();
  expect(screen.getAllByText('PO-2026-000001').length).toBe(2);
  fireEvent.click(screen.getByRole('button', { name: /Import WBS/ }));
  const ta = screen.getByPlaceholderText(/Architectural finishes/);
  fireEvent.change(ta, { target: { value: '3,Architectural finishes,0\n3.1.1,Orphan,10\n1.1.1,Dup,5' } });
  fireEvent.click(screen.getByRole('button', { name: /Validate/ }));
  expect(screen.getByText(/Line 2: parent 3.1 does not exist/)).toBeTruthy();
  expect(screen.getByText(/Line 3: code 1.1.1 already exists/)).toBeTruthy();
  fireEvent.change(ta, { target: { value: 'code,name,budget\n3,Architectural finishes,0\n3.1,Plastering, 0\n3.1.1,Internal plaster,25000' } });
  fireEvent.click(screen.getByRole('button', { name: /Validate/ }));
  expect(screen.getByText(/3 WBS elements imported into P-001/)).toBeTruthy();
  expect(screen.getByText('Internal plaster')).toBeTruthy();
});

test('dropdowns are pre-filled: PR WBS lines and WBS parent', () => {
  render(<App />);
  nav(/^\+ New PR$/);
  const wbs = Array.from((document.getElementById('w1') as HTMLSelectElement).options).map((o) => o.value).filter(Boolean);
  expect(wbs).toEqual(['1.1.1', '1.1.2', '1.2.1', '2.1.1', '2.2.1']); // leaf elements of P-001
  set('project', 'P-002');
  expect(Array.from((document.getElementById('w1') as HTMLSelectElement).options).map((o) => o.value).filter(Boolean))
    .toEqual(['1.1.1', '1.2.1', '2.1.1', '2.2.1', '3.1.1']);
  nav(/Dashboard/); nav(/^\+ New WBS element$/);
  const par = Array.from((document.getElementById('parent') as HTMLSelectElement).options).map((o) => o.value);
  expect(par).toContain('1.1'); expect(par.length).toBe(12); // top level + 11 P-001 elements
  set('project', 'P-002');
  expect(Array.from((document.getElementById('parent') as HTMLSelectElement).options).length).toBe(14);
});
