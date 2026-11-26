import { createBrowserRouter } from 'react-router-dom';
import { Layout } from '@/shared/components/layout/Layout';
import { AuthLayout } from '@/shared/components/layout/AuthLayout';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ProjectListPage } from '@/features/projects/ProjectListPage';
import { ProjectFormPage } from '@/features/projects/ProjectFormPage';
import { ProjectTimelinePage } from '@/features/projects/ProjectTimelinePage';
import { ResourceManagementPage } from '@/features/resources/ResourceManagementPage';
import { POListPage } from '@/features/purchase-orders/POListPage';
import { POFormPage } from '@/features/purchase-orders/POFormPage';
import { PODetailPage } from '@/features/purchase-orders/PODetailPage';
import { SupportListPage } from '@/features/support/SupportListPage';
import { SupportFormPage } from '@/features/support/SupportFormPage';
import { SupportTimelinePage } from '@/features/support/SupportTimelinePage';
import { BillingHubPage } from '@/features/billing/BillingHubPage';
import { BillingFormPage } from '@/features/billing/BillingFormPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { RoleRateListPage } from '@/features/master/role-rates/RoleRateListPage';
import { RoleRateFormPage } from '@/features/master/role-rates/RoleRateFormPage';
import { MemberListPage } from '@/features/master/members/MemberListPage';
import { MemberFormPage } from '@/features/master/members/MemberFormPage';
import { MasterApplicationListPage } from '@/features/master/applications/MasterApplicationListPage';
import { MasterApplicationFormPage } from '@/features/master/applications/MasterApplicationFormPage';
import { RoleListPage } from '@/features/master/roles/RoleListPage';
import { RoleFormPage } from '@/features/master/roles/RoleFormPage';
import { CompanyListPage } from '@/features/master/companies/CompanyListPage';
import { CompanyFormPage } from '@/features/master/companies/CompanyFormPage';
import { DepartmentListPage } from '@/features/master/departments/DepartmentListPage';
import { DepartmentFormPage } from '@/features/master/departments/DepartmentFormPage';
import { BusinessOwnerListPage } from '@/features/master/business-owners/BusinessOwnerListPage';
import { BusinessOwnerFormPage } from '@/features/master/business-owners/BusinessOwnerFormPage';
import { HolidayListPage } from '@/features/master/holidays/HolidayListPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ProfilePage } from '@/features/auth/ProfilePage';
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage';


export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        index: true,
        element: <DashboardPage />
      },
      {
        path: 'projects',
        element: <ProjectListPage />
      },
      {
        path: 'projects/new',
        element: <ProjectFormPage />
      },
      {
        path: 'projects/:id',
        element: <ProjectFormPage />
      },
      {
        path: 'projects/:id/timeline',
        element: <ProjectTimelinePage />
      },
      {
        path: 'timeline',
        element: <ProjectTimelinePage />
      },
      {
        path: 'resources',
        element: <ResourceManagementPage />
      },
      {
        path: 'purchase-orders',
        element: <POListPage />
      },
      {
        path: 'purchase-orders/new',
        element: <POFormPage />
      },
      {
        path: 'purchase-orders/:id',
        element: <PODetailPage />
      },
      {
        path: 'purchase-orders/:id/edit',
        element: <POFormPage />
      },
      {
        path: 'support',
        element: <SupportListPage />
      },
      {
        path: 'support/new',
        element: <SupportFormPage />
      },
      {
        path: 'support/:id',
        element: <SupportFormPage />
      },
      {
        path: 'support/:id/timeline',
        element: <SupportTimelinePage />
      },
      {
        path: 'master',
        children: [
          {
            path: 'companies',
            element: <CompanyListPage />
          },
          {
            path: 'companies/new',
            element: <CompanyFormPage />
          },
          {
            path: 'companies/:id',
            element: <CompanyFormPage />
          },
          {
            path: 'departments',
            element: <DepartmentListPage />
          },
          {
            path: 'departments/new',
            element: <DepartmentFormPage />
          },
          {
            path: 'departments/:id',
            element: <DepartmentFormPage />
          },
          {
            path: 'business-owners',
            element: <BusinessOwnerListPage />
          },
          {
            path: 'business-owners/new',
            element: <BusinessOwnerFormPage />
          },
          {
            path: 'business-owners/:id',
            element: <BusinessOwnerFormPage />
          },
          {
            path: 'applications',
            element: <MasterApplicationListPage />
          },
          {
            path: 'applications/new',
            element: <MasterApplicationFormPage />
          },
          {
            path: 'applications/:id',
            element: <MasterApplicationFormPage />
          },
          {
            path: 'projects',
            element: <MasterApplicationListPage />
          },
          {
            path: 'projects/new',
            element: <MasterApplicationFormPage />
          },
          {
            path: 'projects/:id',
            element: <MasterApplicationFormPage />
          },
          {
            path: 'roles',
            element: <RoleListPage />
          },
          {
            path: 'roles/new',
            element: <RoleFormPage />
          },
          {
            path: 'roles/:id',
            element: <RoleFormPage />
          },
          {
            path: 'role-rates',
            element: <RoleRateListPage />
          },
          {
            path: 'role-rates/new',
            element: <RoleRateFormPage />
          },
          {
            path: 'role-rates/:id',
            element: <RoleRateFormPage />
          },
          {
            path: 'members',
            element: <MemberListPage />
          },
          {
            path: 'members/new',
            element: <MemberFormPage />
          },
          {
            path: 'members/:id',
            element: <MemberFormPage />
          },
          {
            path: 'holidays',
            element: <HolidayListPage />
          }
        ]
      },
      {
        path: 'billing',
        element: <BillingHubPage />
      },
      {
        path: 'billing/new',
        element: <BillingFormPage />
      },
      {
        path: 'reports',
        element: <ReportsPage />
      },
      {
        path: 'profile',
        element: <ProfilePage />
      },
      {
        path: 'profile/change-password',
        element: <ChangePasswordPage />
      }
    ]
  },
  {
    element: <AuthLayout />,
    children: [
      {
        path: '/login',
        element: <LoginPage />
      },
      {
        path: '/register',
        element: <RegisterPage />
      }
    ]
  },
  {
    path: '*',
    element: <div>Page not found</div>
  }
]);
