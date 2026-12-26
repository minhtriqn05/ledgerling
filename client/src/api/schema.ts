// Written by npm run docs:sync from the OpenAPI description of the server. Do not edit it by hand.

export interface Schemas {
  Session: {
    token: string;
    user: Schemas['User'];
  };
  User: {
    _id: string;
    name: string;
    email: string;
    role: 'user' | 'admin';
    status: 'active' | 'disabled';
    avatar?: {
      type: 'preset' | 'upload';
      value: string;
    };
    isDemo: boolean;
    preferences: {
      theme: 'light' | 'dark' | 'system';
      weekStartsOn: 'monday' | 'sunday';
      language?: 'en' | 'vi' | 'fr' | 'de' | 'es' | 'zh-CN' | 'ja' | 'ko';
      notifications: {
        budget: boolean;
        goals: boolean;
        recurring: boolean;
        weekly: boolean;
      };
    };
    createdAt: string;
    updatedAt: string;
  };
  Category: {
    _id: string;
    name: string;
    type: 'income' | 'expense' | 'debt';
    debtKind: 'lend' | 'borrow' | 'collect' | 'repay' | null;
    system: boolean;
    color: string;
    icon: string | null;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Transaction: {
    _id: string;
    wallet: Schemas['WalletSummary'];
    category: Schemas['CategorySummary'];
    type: 'income' | 'expense' | 'debt';
    debtKind?: 'lend' | 'borrow' | 'collect' | 'repay';
    debt?: Schemas['DebtSummary'];
    goal?: {
      _id: string;
      name: string;
      color: string;
    };
    amount: number;
    currency: string;
    note: string;
    tags: string[];
    recurringRuleId?: string;
    date: string;
    clientId?: string;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  WalletSummary: {
    _id: string;
    name: string;
    type: 'cash' | 'bank' | 'ewallet';
    color: string;
    archived: boolean;
  };
  CategorySummary: {
    _id: string;
    name: string;
    color: string;
    icon: string | null;
  };
  DebtSummary: {
    _id: string;
    person: string;
    kind: 'borrow' | 'lend';
    dueDate: string | null;
  };
  MonthTotals: {
    month: string;
    totalIncome: number;
    totalExpense: number;
    actualExpense: number;
    savingExpense: number;
    balance: number;
  };
  Dashboard: {
    month: string;
    summary: Schemas['Summary'];
    daily: Schemas['Daily'];
    insights: Schemas['InsightList'];
    budgets: Schemas['Budget'][];
    recent: Schemas['Transaction'][];
    wallets: Schemas['Wallet'][];
    goals: Schemas['Goal'][];
    debts: Schemas['Debt'][];
  };
  Summary: {
    currency: string;
    month: string;
    totalIncome: number;
    totalExpense: number;
    actualExpense: number;
    savingExpense: number;
    balance: number;
    expenseByCategory: {
      categoryId: string;
      name: string;
      color: string;
      icon: string | null;
      type: 'expense' | 'saving';
      total: number;
    }[];
    byMonth: {
      month: string;
      income: number;
      expense: number;
      saving: number;
    }[];
    accounts: {
      balance: number;
      saved: number;
      available: number;
      payable: number;
      receivable: number;
    };
    hasTransactions: boolean;
  };
  Daily: {
    month: string;
    currency: string;
    days: {
      date: string;
      actual: number;
      saving: number;
    }[];
  };
  InsightList: {
    month: string;
    currency: string;
    insights: {
      type: 'category-up' | 'category-down' | 'budget-forecast' | 'no-spend-days' | 'savings-rate' | 'largest-expense';
      severity: 'warning' | 'success' | 'info';
      message: string;
      code: 'CATEGORY_UP' | 'CATEGORY_DOWN' | 'BUDGET_OVER' | 'BUDGET_FORECAST' | 'NO_SPEND_NONE' | 'NO_SPEND_DAYS' | 'SAVINGS_NO_INCOME' | 'SAVINGS_NEGATIVE' | 'SAVINGS_GOOD' | 'SAVINGS_LOW' | 'LARGEST_EXPENSE';
      params: Record<string, string | number>;
      link: string;
    }[];
  };
  Budget: {
    _id: string;
    category: Schemas['CategorySummary'];
    month: string;
    amount: number;
    spent: number;
    remaining: number;
    percent: number;
    status: 'ok' | 'warning' | 'over';
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Wallet: {
    _id: string;
    name: string;
    type: 'cash' | 'bank' | 'ewallet';
    color: string;
    initialBalance: number;
    archived: boolean;
    isDefault: boolean;
    income: number;
    expense: number;
    debtIn: number;
    debtOut: number;
    transfersIn: number;
    transfersOut: number;
    balance: number;
    saved: number;
    available: number;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Goal: {
    _id: string;
    name: string;
    targetAmount: number;
    savedAmount: number;
    deadline: string | null;
    color: string;
    progress: number;
    remaining: number;
    completed: boolean;
    wallets: {
      wallet: Schemas['WalletSummary'];
      saved: number;
    }[];
    contributions?: Schemas['Contribution'][];
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Contribution: {
    _id: string;
    amount: number;
    note: string;
    date: string;
    wallet: Schemas['WalletSummary'];
  };
  Debt: {
    _id: string;
    kind: 'borrow' | 'lend';
    person: string;
    dueDate: string | null;
    principal: number;
    paid: number;
    remaining: number;
    status: 'open' | 'settled';
    date: string;
    wallet: Schemas['WalletSummary'];
    category: {
      _id: string;
      name: string;
      color: string;
      icon: string | null;
      type: 'debt';
      debtKind: 'lend' | 'borrow' | 'collect' | 'repay';
      system: boolean;
    };
    note: string;
    openingId: string;
    payments: number;
    lastPaymentDate: string | null;
    history?: {
      _id: string;
      wallet: Schemas['WalletSummary'];
      category: {
        _id: string;
        name: string;
        color: string;
        icon: string | null;
        type: 'debt';
        debtKind: 'lend' | 'borrow' | 'collect' | 'repay';
        system: boolean;
      };
      type: 'income' | 'expense' | 'debt';
      debtKind?: 'lend' | 'borrow' | 'collect' | 'repay';
      debt: string;
      goal?: {
        _id: string;
        name: string;
        color: string;
      };
      amount: number;
      currency: string;
      note: string;
      tags: string[];
      recurringRuleId?: string;
      date: string;
      clientId?: string;
      version: number;
      createdAt: string;
      updatedAt: string;
    }[];
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Template: {
    _id: string;
    name: string;
    category: {
      _id: string;
      name: string;
      color: string;
      icon: string | null;
      type: 'income' | 'expense';
    };
    amount: number;
    note: string;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  RecurringRule: {
    _id: string;
    category: {
      _id: string;
      name: string;
      color: string;
      icon: string | null;
      type: 'income' | 'expense';
    };
    wallet?: Schemas['WalletSummary'];
    amount: number;
    note: string;
    frequency: 'weekly' | 'monthly';
    startDate: string;
    nextRunDate: string;
    endDate: string | null;
    active: boolean;
    ended: boolean;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  MonthlyReport: {
    month: string;
    currency: string;
    totals: {
      income: number;
      expense: number;
      balance: number;
    };
    previousMonth: string;
    previousTotals: {
      income: number;
      expense: number;
      balance: number;
    };
    changes: {
      income: number | null;
      expense: number | null;
      balance: number | null;
    };
    topCategories: {
      categoryId: string;
      name: string;
      color: string;
      icon: string | null;
      type: 'expense' | 'saving';
      total: number;
      percent: number;
      previousTotal: number;
      changePercent: number | null;
    }[];
    dailyExpense: {
      date: string;
      total: number;
      saving: number;
    }[];
    previousDailyExpense: number[];
    averagePerDay: number;
    noSpendDays: number;
    largestExpense: {
      _id: string;
      amount: number;
      note: string;
      date: string;
      category: Schemas['CategorySummary'];
    } | null;
    topTags: {
      tag: string;
      total: number;
      count: number;
    }[];
  };
  YearlyReport: {
    year: number;
    currency: string;
    months: {
      income: number;
      expense: number;
      balance: number;
      month: string;
      previousExpense: number;
    }[];
    totals: {
      income: number;
      expense: number;
      balance: number;
    };
    topExpenseMonth: {
      month: string;
      expense: number;
    } | null;
  };
  Transfer: {
    _id: string;
    from: Schemas['WalletSummary'];
    to: Schemas['WalletSummary'];
    amount: number;
    note: string;
    date: string;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  Notification: {
    _id: string;
    type: 'budget_warning' | 'budget_over' | 'goal_completed' | 'recurring_created' | 'weekly_summary';
    title: string;
    message: string;
    link: string;
    params?: Record<string, unknown>;
    read: boolean;
    version: number;
    createdAt: string;
    updatedAt: string;
  };
  AdminStats: {
    totalUsers: number;
    activeUsers7d: number;
    totalTransactions: number;
    newUsersPerDay: {
      date: string;
      count: number;
    }[];
    transactionsPerDay: {
      date: string;
      count: number;
    }[];
  };
  AdminUser: {
    _id: string;
    name: string;
    email: string;
    avatar?: {
      type: 'preset' | 'upload';
      value: string;
    };
    role: 'user' | 'admin';
    status: 'active' | 'disabled';
    createdAt: string;
    transactionCount: number;
  };
}

// What each route takes and answers
export interface Routes {
  'GET /health': {
    data: {
      version: string;
    };
  };
  'GET /ready': {
    data: {
      database: 'ready';
    };
  };
  'GET /': {
    data: {
      name: string;
      description: string;
      version: string;
      docs: string;
      health: string;
      app: string | null;
      repository: string;
    };
  };
  'POST /auth/register': {
    body: {
      name: string;
      email: string;
      password: string;
      language?: 'en' | 'vi' | 'fr' | 'de' | 'es' | 'zh-CN' | 'ja' | 'ko';
    };
    data: Schemas['Session'];
    meta: {
      unreadNotifications: number;
      hasTransactions: boolean;
    };
  };
  'POST /auth/login': {
    body: {
      email: string;
      password: string;
    };
    data: Schemas['Session'];
    meta: {
      unreadNotifications: number;
      hasTransactions: boolean;
    };
  };
  'POST /auth/demo': {
    data: Schemas['Session'];
    meta: {
      unreadNotifications: number;
      hasTransactions: boolean;
    };
  };
  'GET /auth/me': {
    data: Schemas['User'];
    meta: {
      unreadNotifications: number;
    };
  };
  'POST /auth/logout-all': {
    data: Schemas['Session'];
  };
  'GET /categories': {
    query: {
      type?: 'income' | 'expense' | 'debt';
    };
    data: Schemas['Category'][];
  };
  'POST /categories': {
    body: {
      name: string;
      type: 'income' | 'expense' | 'debt';
      color: string;
      debtKind?: 'lend' | 'borrow' | 'collect' | 'repay';
      icon?: string | null;
    };
    data: Schemas['Category'];
  };
  'GET /categories/{id}': {
    data: Schemas['Category'];
  };
  'PATCH /categories/{id}': {
    body: {
      name?: string;
      color?: string;
      icon?: string | null;
      version?: number;
    };
    data: Schemas['Category'];
  };
  'DELETE /categories/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /transactions': {
    query: {
      month?: string;
      from?: string;
      to?: string;
      type?: 'income' | 'expense' | 'debt';
      categoryId?: string;
      walletId?: string;
      tag?: string;
      q?: string;
      sort?: 'date' | '-date' | 'amount' | '-amount';
      totals?: string;
      days?: string;
      page?: string;
      limit?: string;
      after?: string;
    };
    data: Schemas['Transaction'][];
    meta: {
      page?: number;
      limit: number;
      total?: number;
      totalPages?: number;
      next?: string | null;
      totals?: Schemas['MonthTotals'];
      days?: {
        day: string;
        net: number;
      }[];
    };
  };
  'POST /transactions': {
    body: {
      categoryId: string;
      amount: number;
      walletId?: string;
      debtId?: string;
      currency?: string;
      note?: string;
      date?: string;
      tags?: string[];
      clientId?: string;
    };
    data: Schemas['Transaction'];
  };
  'GET /transactions/export': {
    query: {
      month?: string;
      from?: string;
      to?: string;
      type?: 'income' | 'expense' | 'debt';
      categoryId?: string;
      walletId?: string;
      tag?: string;
      q?: string;
      sort?: 'date' | '-date' | 'amount' | '-amount';
    };
    data: Blob;
  };
  'POST /transactions/import': {
    body: {
      rows: {
        type: string;
        category: string;
        amount: number;
        date?: string;
        currency?: string;
        note?: string;
        tags?: string[];
      }[];
    };
    data: {
      imported: number;
      failed: number;
      errors: {
        row: number;
        message: string;
        code: string;
        params?: {
          name: string;
          type: string;
        };
      }[];
    };
  };
  'POST /transactions/bulk-delete': {
    body: {
      ids: string[];
    };
    data: {
      deleted: number;
    };
  };
  'PATCH /transactions/bulk-category': {
    body: {
      ids: string[];
      categoryId: string;
    };
    data: {
      updated: number;
    };
  };
  'GET /transactions/{id}': {
    data: Schemas['Transaction'];
  };
  'PATCH /transactions/{id}': {
    body: {
      categoryId?: string;
      walletId?: string;
      debtId?: string;
      amount?: number;
      currency?: string;
      note?: string;
      date?: string;
      tags?: string[];
      version?: number;
    };
    data: Schemas['Transaction'];
  };
  'DELETE /transactions/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /dashboard': {
    query: {
      month?: string;
    };
    data: Schemas['Dashboard'];
  };
  'GET /lookups': {
    query: {
      lists: string;
    };
    data: {
      categories?: Schemas['Category'][];
      wallets?: Schemas['Wallet'][];
      templates?: Schemas['Template'][];
      tags?: {
        tag: string;
        count: number;
      }[];
    };
  };
  'GET /stats/summary': {
    query: {
      month?: string;
      currency?: string;
    };
    data: Schemas['Summary'];
  };
  'GET /stats/daily': {
    query: {
      month?: string;
      currency?: string;
    };
    data: Schemas['Daily'];
  };
  'GET /budgets': {
    query: {
      month?: string;
    };
    data: Schemas['Budget'][];
  };
  'POST /budgets': {
    body: {
      categoryId: string;
      month: string;
      amount: number;
    };
    data: Schemas['Budget'];
  };
  'POST /budgets/copy': {
    body: {
      fromMonth: string;
      toMonth: string;
    };
    data: {
      copied: number;
    };
  };
  'PATCH /budgets/{id}': {
    body: {
      amount?: number;
      version?: number;
    };
    data: Schemas['Budget'];
  };
  'DELETE /budgets/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /tags': {
    data: {
      tag: string;
      count: number;
    }[];
  };
  'GET /recurring': {
    data: Schemas['RecurringRule'][];
  };
  'POST /recurring': {
    body: {
      startDate: string;
      endDate?: string | null;
      categoryId: string;
      walletId?: string;
      amount: number;
      note?: string;
      frequency: 'weekly' | 'monthly';
    };
    data: Schemas['RecurringRule'];
  };
  'PUT /recurring/{id}': {
    body: {
      startDate: string;
      endDate?: string | null;
      categoryId: string;
      walletId?: string;
      amount: number;
      note?: string;
      frequency: 'weekly' | 'monthly';
      version?: number;
    };
    data: Schemas['RecurringRule'];
  };
  'DELETE /recurring/{id}': {
    data: {
      _id: string;
    };
  };
  'PATCH /recurring/{id}/toggle': {
    body: {
      active?: boolean;
    };
    data: Schemas['RecurringRule'];
  };
  'GET /goals': {
    data: Schemas['Goal'][];
  };
  'POST /goals': {
    body: {
      name: string;
      targetAmount: number;
      deadline?: string | null;
      color: string;
    };
    data: Schemas['Goal'];
  };
  'GET /goals/{id}': {
    data: Schemas['Goal'];
  };
  'PUT /goals/{id}': {
    body: {
      name: string;
      targetAmount: number;
      deadline?: string | null;
      color: string;
      version?: number;
    };
    data: Schemas['Goal'];
  };
  'DELETE /goals/{id}': {
    data: {
      _id: string;
    };
  };
  'POST /goals/{id}/contributions': {
    body: {
      amount: number;
      note?: string | null;
      date?: string | null;
      walletId?: string | null;
    };
    data: Schemas['Goal'];
  };
  'DELETE /goals/{id}/contributions/{contributionId}': {
    data: Schemas['Goal'];
  };
  'GET /reports/monthly': {
    query: {
      month?: string;
      currency?: string;
    };
    data: Schemas['MonthlyReport'];
  };
  'GET /reports/yearly': {
    query: {
      year?: string;
      currency?: string;
    };
    data: Schemas['YearlyReport'];
  };
  'GET /insights': {
    query: {
      month?: string;
      currency?: string;
    };
    data: Schemas['InsightList'];
  };
  'GET /templates': {
    data: Schemas['Template'][];
  };
  'POST /templates': {
    body: {
      name: string;
      categoryId: string;
      amount: number;
      note?: string;
    };
    data: Schemas['Template'];
  };
  'GET /templates/{id}': {
    data: Schemas['Template'];
  };
  'PATCH /templates/{id}': {
    body: {
      name?: string;
      categoryId?: string;
      amount?: number;
      note?: string;
      version?: number;
    };
    data: Schemas['Template'];
  };
  'DELETE /templates/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /wallets': {
    data: Schemas['Wallet'][];
  };
  'POST /wallets': {
    body: {
      name: string;
      type: 'cash' | 'bank' | 'ewallet';
      color: string;
      initialBalance?: number;
    };
    data: Schemas['Wallet'];
  };
  'GET /wallets/{id}': {
    data: Schemas['Wallet'];
  };
  'PATCH /wallets/{id}': {
    body: {
      name?: string;
      type?: 'cash' | 'bank' | 'ewallet';
      color?: string;
      initialBalance?: number;
      archived?: boolean;
      version?: number;
    };
    data: Schemas['Wallet'];
  };
  'DELETE /wallets/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /transfers': {
    query: {
      page?: string;
      limit?: string;
      after?: string;
      walletId?: string;
    };
    data: Schemas['Transfer'][];
    meta: {
      page?: number;
      limit: number;
      total?: number;
      totalPages?: number;
      next?: string | null;
    };
  };
  'POST /transfers': {
    body: {
      fromWalletId: string;
      toWalletId: string;
      amount: number;
      note?: string;
      date?: string;
    };
    data: Schemas['Transfer'];
  };
  'DELETE /transfers/{id}': {
    data: {
      _id: string;
    };
  };
  'GET /debts': {
    query: {
      status?: 'open' | 'settled';
      kind?: 'borrow' | 'lend';
    };
    data: Schemas['Debt'][];
  };
  'POST /debts': {
    body: {
      kind: 'borrow' | 'lend';
      person: string;
      amount: number;
      dueDate?: string | null;
      walletId?: string;
      categoryId?: string;
      date?: string;
      note?: string;
    };
    data: Schemas['Debt'];
  };
  'GET /debts/{id}': {
    data: Schemas['Debt'];
  };
  'PATCH /debts/{id}': {
    body: {
      person?: string;
      amount?: number;
      dueDate?: string | null;
      walletId?: string;
      categoryId?: string;
      date?: string;
      note?: string;
      version?: number;
    };
    data: Schemas['Debt'];
  };
  'DELETE /debts/{id}': {
    data: {
      _id: string;
      deletedTransactions: number;
    };
  };
  'GET /notifications': {
    query: {
      page?: string;
      limit?: string;
      after?: string;
      unread?: 'true' | 'false';
    };
    data: Schemas['Notification'][];
    meta: {
      page?: number;
      limit: number;
      total?: number;
      totalPages?: number;
      next?: string | null;
      unreadNotifications: number;
    };
  };
  'GET /notifications/unread-count': {
    data: {
      count: number;
    };
  };
  'PATCH /notifications/read-all': {
    data: {
      updated: number;
    };
  };
  'PATCH /notifications/{id}/read': {
    data: Schemas['Notification'];
  };
  'DELETE /notifications/{id}': {
    data: {
      _id: string;
    };
  };
  'PATCH /users/me': {
    body: {
      name: string;
    };
    data: Schemas['User'];
  };
  'DELETE /users/me': {
    body: {
      password: string;
    };
    data: {
      deleted: true;
    };
  };
  'PATCH /users/me/password': {
    body: {
      currentPassword: string;
      newPassword: string;
    };
    data: Schemas['Session'];
  };
  'PATCH /users/me/avatar': {
    body: {
      type: 'preset';
      value: 'cat' | 'dog' | 'panda' | 'rabbit' | 'fox' | 'penguin' | 'bear' | 'tiger' | 'cupcake' | 'milk' | 'strawberry' | 'avocado' | 'donut' | 'pancake' | 'boba' | 'onigiri' | 'cloud' | 'tree' | 'mushroom' | 'sun' | 'flower' | 'moon' | 'cactus' | 'rainbow' | 'robot' | 'astronaut' | 'dino' | 'ghost' | 'rocket' | 'alien' | 'blob' | 'gamepad';
    } | {
      type: 'upload';
      value: string;
    };
    data: Schemas['User'];
  };
  'DELETE /users/me/avatar': {
    data: Schemas['User'];
  };
  'PATCH /users/me/preferences': {
    body: {
      notifications?: {
        budget?: boolean;
        goals?: boolean;
        recurring?: boolean;
        weekly?: boolean;
      };
      theme?: 'light' | 'dark' | 'system';
      weekStartsOn?: 'monday' | 'sunday';
      language?: 'en' | 'vi' | 'fr' | 'de' | 'es' | 'zh-CN' | 'ja' | 'ko';
    };
    data: Schemas['User'];
  };
  'GET /users/me/export': {
    data: {
      exportedAt: string;
      profile: Schemas['User'];
      categories: {
        _id: string;
        name: string;
        type: 'income' | 'expense' | 'debt' | 'saving';
        debtKind: 'lend' | 'borrow' | 'collect' | 'repay' | null;
        system: boolean;
        color: string;
        icon: string | null;
        version: number;
        createdAt: string;
        updatedAt: string;
      }[];
      transactions: {
        _id: string;
      }[];
      budgets: {
        _id: string;
      }[];
      recurringRules: {
        _id: string;
      }[];
      goals: {
        _id: string;
      }[];
      templates: {
        _id: string;
      }[];
      wallets: {
        _id: string;
      }[];
      transfers: {
        _id: string;
      }[];
      debts: {
        _id: string;
      }[];
    };
  };
  'GET /admin/stats': {
    data: Schemas['AdminStats'];
  };
  'GET /admin/users': {
    query: {
      q?: string;
      page?: string;
      limit?: string;
      after?: string;
    };
    data: Schemas['AdminUser'][];
    meta: {
      page?: number;
      limit: number;
      total?: number;
      totalPages?: number;
      next?: string | null;
    };
  };
  'PATCH /admin/users/{id}/status': {
    body: {
      status: 'active' | 'disabled';
    };
    data: Schemas['AdminUser'];
  };
}
