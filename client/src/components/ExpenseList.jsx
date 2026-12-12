import ExpenseCard from "./ExpenseCard.jsx";

export default function ExpenseList({ expenses, onUpdate, onDelete }) {
  if (expenses.length === 0) return <p className="empty">No expenses yet. Type one above, like “coffee 120 this morning”.</p>;
  return (
    <ul className="list">
      {expenses.map((e) => <ExpenseCard key={e._id} expense={e} onUpdate={onUpdate} onDelete={onDelete} />)}
    </ul>
  );
}
