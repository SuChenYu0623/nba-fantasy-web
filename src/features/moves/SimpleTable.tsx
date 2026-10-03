import type { ReactNode } from "react";

export function SimpleTable({ label, headers, children }: { label: string; headers: string[]; children: ReactNode }) {
  return (
    <table aria-label={label} className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col" className="whitespace-nowrap border-b px-2 py-2 text-left font-medium">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export function Td({ children }: { children: ReactNode }) {
  return <td className="px-2 py-1 align-top tabular-nums">{children}</td>;
}
