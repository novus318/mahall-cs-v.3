"use client"

import * as React from "react"
import {
  LayoutDashboard,
  Package,
  Building2,
  FileText,
  User,
  Wallet,
  SquareTerminal,
  MessageCircle,
  Heart,
  Settings2,
  Megaphone,
  LayoutTemplate,
  Bell,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar"

const data = {
  user: {
    name: "User",
    email: "user@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  groups: [
    {
      label: "Overview",
      items: [
        {
          title: "Dashboard",
          url: "/dashboard",
          icon: LayoutDashboard,
        },
        {
          title: "WhatsApp",
          url: "/dashboard/whatsapp",
          icon: MessageCircle,
          items: [
            {
              title: "Inbox",
              url: "/dashboard/whatsapp",
            },
            {
              title: "Bulk Messaging",
              url: "/dashboard/whatsapp/broadcast",
              icon: Megaphone,
            },
            {
              title: "Templates",
              url: "/dashboard/whatsapp/templates",
              icon: LayoutTemplate,
            },
            {
              title: "Dues Reminders",
              url: "/dashboard/whatsapp/reminders",
              icon: Bell,
            },
          ],
        },
      ],
    },
    {
      label: "Management",
      items: [
        {
          title: "Finances",
          url: "#",
          icon: Wallet,
          items: [
            {
              title: "Accounts",
              url: "/dashboard/accounts",
            },
               {
              title: "Receipts (Income)",
              url: "/dashboard/receipts",
            },
            {
              title: "Payments (Expenses)",
              url: "/dashboard/payments",
            },
            {
              title: "Tuition Fee (Dues)",
              url: "/dashboard/collections",
            },
            {
              title: "Rent Collections",
              url: "/dashboard/rent/collections",
            },
               {
              title: "Loans",
              url: "/dashboard/payables",
            },
            {
              title: "Transactions",
              url: "/dashboard/transactions",
            },
            {
              title: "Income & Expense Report",
              url: "/dashboard/reports/income-expense",
            },
            {
              title: "Receivables Report",
              url: "/dashboard/reports/receivables",
            },
            {
              title: "Payables Report",
              url: "/dashboard/reports/payables",
            }
          ]
        },
        {
          title: "Family Management",
          url: "#",
          icon: SquareTerminal,
          items: [
            {
              title: "Families",
              url: "/dashboard/families",
            },
            {
              title: "Houses",
              url: "/dashboard/houses",
            },
            {
              title: "Members",
              url: "/dashboard/members",
            },
          ],
        },
        {
          title: "Property Management",
          url: "#",
          icon: Building2,
          items: [
            {
              title: "Buildings & Rooms",
              url: "/dashboard/buildings",
              icon: Building2
            },
              {
              title: "Inventory (Assets)",
              url: "/dashboard/inventory",
              icon: Package
            },
            {
              title: "Rental Contracts",
              url: "/dashboard/contracts",
              icon: FileText
            },
          ]
        },
        {
          title: "Staff Management",
          url: "#",
          icon: User,
          items: [
            {
              title: "Staff Directory",
              url: "/dashboard/staff",
              icon: User,
            }
          ]
        },
      ],
    },
     {
      label: "Messaging",
      items: [
        {
          title: "WhatsApp",
          url: "/dashboard/whatsapp",
          icon: MessageCircle,
          items: [
            {
              title: "Inbox",
              url: "/dashboard/whatsapp",
            },
            {
              title: "Bulk Messaging",
              url: "/dashboard/whatsapp/broadcast",
              icon: Megaphone,
            },
            {
              title: "Templates",
              url: "/dashboard/whatsapp/templates",
              icon: LayoutTemplate,
            },
            {
              title: "Dues Reminders",
              url: "/dashboard/whatsapp/reminders",
              icon: Bell,
            },
          ],
        },
      ],
    },
     {
      label: "Documents",
      items: [
        {
          title: "Certificates",
          url: "#",
          icon: FileText,
            items: [
        {
              title: "Nikah Register",
              url: "/dashboard/nikah-registers",
            },
            {
              title: "Death Register",
              url: "/dashboard/death-registers",
              icon: Heart
            },
      ],
        },
      ],
    },
    {
      label: "Administration",
      items: [
        {
          title: "Settings",
          url: "/dashboard/settings",
          icon: Settings2,
        }
      ],
    },
  ]
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="border-b border-sidebar-border py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a href="/dashboard" className="gap-3">
                <div className="flex aspect-square size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <img src="/logo-white.png" alt="TMJ" className="size-6 rounded" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Mahall Management</span>
                  <span className="truncate text-xs text-sidebar-foreground/60">TMJ Committee</span>
                </div>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain groups={data.groups} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
