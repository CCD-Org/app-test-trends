import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, ButtonGroup, DynamicTable, Heading, Inline, LineChart, Link, Lozenge, SectionMessage, Spinner, Stack, Text, Tooltip,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { signed } from '../lib/trends';

const App = () => {
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    invoke('getTrends', { days }).then(setData).catch((e) => setError(String(e?.message || e)));
  }, [days]);

  if (error || data?.error) {
    return <SectionMessage appearance="error" title="Test trends"><Text>{error || data.error}</Text></SectionMessage>;
  }

  const head = {
    cells: [
      { key: 'component', content: 'Komponent' },
      { key: 'project', content: 'Projekt' },
      { key: 'date', content: 'Ostatni przebieg' },
      { key: 'executed', content: 'Uruchomione' },
      { key: 'delta1', content: 'Zmiana / dzien' },
      { key: 'delta7', content: 'Zmiana / 7 dni' },
      { key: 'result', content: 'Wynik' },
      { key: 'cycle', content: 'Cykl QMetry' },
    ],
  };
  const rows = (data?.components || []).map((c) => ({
    key: c.component,
    cells: [
      { key: 'component', content: c.component },
      { key: 'project', content: c.project },
      { key: 'date', content: c.stale ? <Tooltip content="Brak przebiegu z dzisiaj"><Lozenge appearance="moved">{c.last.date}</Lozenge></Tooltip> : c.last.date },
      { key: 'executed', content: String(c.last.executed) },
      { key: 'delta1', content: signed(c.delta1) },
      { key: 'delta7', content: signed(c.delta7) },
      {
        key: 'result',
        content: c.last.fail
          ? <Lozenge appearance="removed" isBold>{`Fail ${c.last.fail}`}</Lozenge>
          : <Lozenge appearance="success" isBold>{`Pass ${c.last.pass}`}</Lozenge>,
      },
      { key: 'cycle', content: <Link href={c.last.cycle.url} openNewTab>{c.last.cycle.key}</Link> },
    ],
  }));

  return (
    <Stack space="space.200">
      <Heading as="h2">Test trends - testy automatyczne</Heading>
      <Text>Liczba uruchomionych przypadkow testow automatycznych per komponent z nocnego przebiegu na main (cykle QMetry "Daily ...").</Text>
      <ButtonGroup label="Okres">
        {(data?.options || [7, 14, 30]).map((d) => (
          <Button key={d} appearance={d === days ? 'primary' : 'default'} onClick={() => setDays(d)}>{`${d} dni`}</Button>
        ))}
      </ButtonGroup>
      {!data && <Spinner label="Ladowanie cykli QMetry" />}
      {data && !data.components.length && (
        <SectionMessage appearance="information" title="Brak przebiegow">
          <Text>W ostatnich {days} dniach nie ma cykli "Daily ..." - workflow nightly-tests w repo platform jeszcze ich nie zalozyl.</Text>
        </SectionMessage>
      )}
      {data && data.components.length > 0 && (
        <Stack space="space.200">
          <LineChart
            data={data.series}
            xAccessor="date"
            yAccessor="executed"
            colorAccessor="component"
            title="Uruchomione przypadki dziennie"
            subtitle={`${data.days[0]} - ${data.today}`}
          />
          <Inline space="space.100"><Text>Zmiana = roznica liczby uruchomionych przypadkow wzgledem poprzedniego przebiegu i przebiegu sprzed 7 dni.</Text></Inline>
          <DynamicTable head={head} rows={rows} />
        </Stack>
      )}
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
