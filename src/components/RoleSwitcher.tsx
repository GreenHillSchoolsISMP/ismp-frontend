import React, { useEffect, useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { Check, Star } from 'lucide-react';
import { useOptionalUser } from '../context/UserContext';
import { EMPTY_WORK_CONTEXT } from '../api/context';
import { dashboardPathForRole } from '../api/sso';
import type { ContextOptionDto, ContextPlacementDto } from '../api/types';
import { useHeaderPanel } from '../hooks/useHeaderPanel';
import { announceContextSwitch } from '../utils/contextNotice';
import {
  assignmentCount,
  displayRoleForCode,
  displayRoleForContext,
} from '../utils/workContext';
import { HeaderPanel } from './HeaderPanel';
import './RoleSwitcher.css';

/** The panel's own width; the shared cap and the screen still apply. */
const PANEL_WIDTH = 320;

/**
 * Sends the tab to `path` through the router. Its own component because it must
 * only be rendered where a router exists — the header is also rendered on its
 * own, by tests and by pages outside the app shell.
 */
const GoTo: React.FC<{ path: string }> = ({ path }) => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(path, { replace: true });
  }, [navigate, path]);
  return null;
};

interface RoleSwitcherProps {
  /** Controlled: the ⋮ menu's "Change roles" row opens it. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The ⋮ button, which this panel hangs from. */
  anchorRef?: React.RefObject<HTMLButtonElement | null>;
}

/** Whether this placement is the one the account is working as right now. */
function isWorkingAs(
  active: { role_code: string; placements?: ContextPlacementDto[] } | null,
  roleCode: string,
  placementId: number
): boolean {
  if (!active || active.role_code !== roleCode) return false;
  return (active.placements ?? []).some(
    (placement) => placement.placement_id === placementId
  );
}

/**
 * The "Change roles" panel: every role and place the account holds, one row
 * each, the one in hand marked.
 *
 * It offers nothing the server would refuse: the rows are exactly the
 * assignments in the session's own context, and the server checks them again
 * on the way in. Switching keeps the session — it is one more request, not a
 * second sign-in — and lands the person on the home page of the role they just
 * picked, because the page they were on may be one that role may not open.
 *
 * A deployment that does not run the context engine answers with no options,
 * and then the ⋮ menu does not offer this panel at all.
 */
export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  open,
  onOpenChange,
  anchorRef,
}) => {
  const user = useOptionalUser();
  const work = user?.workContext ?? EMPTY_WORK_CONTEXT;
  const options = work.options ?? EMPTY_WORK_CONTEXT.options;
  const switching = user?.isSwitchingContext ?? false;
  const applySwitch = user?.switchContext;
  const inRouter = useInRouterContext();
  const [error, setError] = useState('');
  const [goPath, setGoPath] = useState('');

  const { close, placement, panelRef, panelId } = useHeaderPanel(PANEL_WIDTH, {
    open,
    onOpenChange,
    anchorRef,
  });

  const active = work.active ?? null;
  const activeRole = displayRoleForContext(active);
  const total = assignmentCount(options);

  // A fresh open is a fresh attempt: last time's refusal is not news.
  useEffect(() => {
    if (open) setError('');
  }, [open]);

  const choose = async (
    option: ContextOptionDto,
    choice: ContextPlacementDto
  ) => {
    if (!applySwitch || switching) return;
    if (isWorkingAs(active, option.role_code, choice.placement_id)) {
      close();
      return;
    }
    setError('');
    const result = await applySwitch(option.role_code, choice.placement_id);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    close();
    const label = result.context.label || choice.label;
    announceContextSwitch(`You are now working as ${label}.`);
    const role = displayRoleForCode(
      result.context.role_code,
      result.context.role_label
    );
    const path = dashboardPathForRole(role);
    if (inRouter) setGoPath(path);
    else window.location.assign(path);
  };

  return (
    <>
      {inRouter && goPath !== '' && <GoTo path={goPath} />}

      <HeaderPanel
        open={open}
        onClose={close}
        panelRef={panelRef}
        panelId={panelId}
        label="Change roles"
        placement={placement}
        className="role-switcher"
      >
        <h2 className="role-switcher__heading">Change roles</h2>

        {activeRole && (
          <p className="role-switcher__now">
            You are working as <strong>{activeRole}</strong>
            {active?.scope_label ? `, ${active.scope_label}` : ''}.
          </p>
        )}

        {total > 0 ? (
          <p className="role-switcher__hint">
            Your account holds more than one role or place. Pick the one you are
            working as now; you stay signed in.
          </p>
        ) : (
          <p className="role-switcher__empty">
            {work.setupRequired
              ? 'Your department and campus have not been set up yet. An administrator has to do that before you can choose a role.'
              : 'You have no roles to choose from yet. Your administrator sets them up.'}
          </p>
        )}

        {options.map((option) => {
          const roleName = displayRoleForCode(option.role_code, option.role_label);
          return (
            <section className="role-switcher__group" key={option.role_code}>
              <h3 className="role-switcher__role">{roleName}</h3>
              <ul className="role-switcher__list">
                {(option.placements ?? []).map((choice) => {
                  const current = isWorkingAs(
                    active,
                    option.role_code,
                    choice.placement_id
                  );
                  return (
                    <li key={choice.placement_id}>
                      <button
                        type="button"
                        className={`role-switcher__row${
                          current ? ' role-switcher__row--current' : ''
                        }`}
                        title={choice.label}
                        aria-current={current ? 'true' : undefined}
                        disabled={switching}
                        onClick={() => void choose(option, choice)}
                      >
                        <span className="role-switcher__scope">
                          {choice.scope_label}
                        </span>
                        {current && (
                          <span className="role-switcher__mark">
                            <Check size={16} aria-hidden="true" />
                            <span className="role-switcher__mark-text">
                              Working as
                            </span>
                          </span>
                        )}
                        {!current && choice.is_default && (
                          <span
                            className="role-switcher__mark role-switcher__mark--default"
                            title="Your default place for this role"
                          >
                            <Star size={15} aria-hidden="true" />
                            <span className="role-switcher__mark-text">
                              Default
                            </span>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {switching && (
          <p className="role-switcher__status" role="status">
            Changing your role…
          </p>
        )}

        {error && (
          <p className="role-switcher__error" role="alert">
            {error}
          </p>
        )}
      </HeaderPanel>
    </>
  );
};
