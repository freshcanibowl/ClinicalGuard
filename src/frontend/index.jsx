import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text,
  Button,
  Badge,
  Stack,
  Inline,
  SectionMessage
} from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadAudit = async () => {
    const data = await invoke('getStoredAudit');
    setAudit(data);
  };

  useEffect(() => {
    loadAudit();
  }, []);

  const handleRunAudit = async () => {
    setLoading(true);
    const updated = await invoke('triggerManualAudit');
    setAudit(updated);
    setLoading(false);
  };

  const getBadgeAppearance = (status) => {
    if (status === 'PASSED') return 'added';
    if (status === 'WARNING') return 'moved';
    return 'removed';
  };

  return (
    <Stack space="space.150">
      <Inline spread="space-between" alignBlock="center">
        <Inline space="space.100" alignBlock="center">
          <Text weight="bold">Guardrail Status:</Text>
          {audit ? (
            <Badge appearance={getBadgeAppearance(audit.status)}>{audit.status}</Badge>
          ) : (
            <Badge appearance="default">NOT AUDITED</Badge>
          )}
        </Inline>
        <Button appearance="primary" onClick={handleRunAudit} isDisabled={loading}>
          {loading ? 'Auditing...' : 'Run Guardrail Check'}
        </Button>
      </Inline>

      {audit && audit.findings && audit.findings.length > 0 && (
        <Stack space="space.100">
          {audit.findings.map((item) => (
            <SectionMessage
              key={item.ruleId}
              title={`${item.ruleId} (${item.severity})`}
              appearance={item.severity === 'HIGH' ? 'error' : 'warning'}
            >
              <Text>{item.message}</Text>
            </SectionMessage>
          ))}
        </Stack>
      )}

      {audit && audit.findings && audit.findings.length === 0 && (
        <SectionMessage title="All Guardrails Passed" appearance="confirmation">
          <Text>No clinical safety or PHI compliance violations detected.</Text>
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
