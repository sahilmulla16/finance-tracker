import React, { useState } from "react";
import { Enter } from "../../ui";
import { Badge, Item, Note, Tabs } from "./Kit";
import { catalog, keys, groups, Follow } from "./inventory";
import { card } from "../Design";
import { useT } from "../../ui";
export function Library({ ask }: { ask: Follow }) {
  const [group, select] = useState(0),
    t = useT();
  return (
    <>
      <Note>Choose a question to try with Zeno’s sample wallet in ₹.</Note>
      <Tabs labels={groups} index={group} select={select} />
      <Enter
        key={group}
        style={[card(t.dark), { paddingVertical: 3, paddingHorizontal: 13 }]}
      >
        {keys
          .filter((k) => catalog[k][2] === group)
          .map((k, i) => {
            const [title, question, , Icon] = catalog[k];
            return (
              <Item
                key={k}
                title={title}
                detail={question}
                icon={<Badge Icon={Icon} i={i} />}
                action={() => ask(k)}
              />
            );
          })}
      </Enter>
    </>
  );
}
