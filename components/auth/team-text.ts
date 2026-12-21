// Clerk calls a team an "organization". These are the texts a user can reach in this app, saying "team" instead
// (prompts/08-teams.md). Anything left out keeps Clerk's English.

/** The account menu, which is Clerk's preview component and has its own text. */
export const menuText = {
  overrides: {
    userButton: {
      organizations: { notSelected: "No team selected", loading: "Loading teams…" },
      manage: { invite: "Invite people", organization: "Manage team", createOrganization: "Create team" },
    },
  },
};

/** The windows the menu opens: create a team, invite people, manage a team. */
export const clerkText = {
  formFieldLabel__organizationName: "Team name",
  formFieldInputPlaceholder__organizationName: "Team name",
  createOrganization: {
    title: "Create team",
    formButtonSubmit: "Create team",
    invitePage: { formButtonReset: "Skip" },
  },
  organizationProfile: {
    navbar: { title: "Team", description: "Manage your team." },
    start: { profileSection: { title: "Team profile" } },
    profilePage: {
      title: "Update profile",
      successMessage: "The team has been updated.",
      dangerSection: {
        leaveOrganization: {
          title: "Leave team",
          messageLine1: "Are you sure you want to leave this team? You will lose access to its chats and ads.",
          messageLine2: "You can come back only if someone invites you again.",
          successMessage: "You've left the team.",
          actionDescription: 'Type "{{organizationName}}" below to continue.',
        },
      },
    },
    invitePage: { title: "Invite people", subtitle: "Enter or paste one or more email addresses, separated by spaces or commas." },
    membersPage: {
      activeMembersTab: { menuAction__remove: "Remove from team" },
    },
  },
};
