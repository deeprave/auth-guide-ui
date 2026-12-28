# Initial login and session

## Problem and outcome

Provide an accessible login and minimal authenticated destination using the current auth-guide browser session contract. The backend owns session validity and provider credentials; the UI uses the backend’s temporary login binding before authentication and its separate session cookie and CSRF token afterwards. A missing CSRF cookie ends local authentication and returns the user to login. See [requirements.md](requirements.md) for the observable outcome.

## Boundaries

Signup, password change, recovery and verification-cookie handling remain separately scoped. Do not add a dependency on an unfinished change. Preserve the GitHub CI migration included in this delivery. Historical GitLab work remains independently hosted.

## Evidence

The existing contract and its behavior when an authenticated session cookie remains but CSRF is missing are described in [design.md](design.md). The backend contract is documented in `../auth-guide/README.md` and implemented in `../auth-guide/src/auth_guide/management_api.py`. [Review applicability](review-applicability.md) records how the architecture change affects existing work and findings. Verify through public UI and provider interfaces with isolated test data. The file-level build strategy and preservation assessment are in [implementation-assessment.md](implementation-assessment.md).
