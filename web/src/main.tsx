import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Forms, Layout } from "@/components/layout";
import NoteCard from "@/pages/card-note";
import Cards from "@/pages/cards";
import Emails from "@/pages/emails";
import OneEvent from "@/pages/event";
import EditEvent from "@/pages/event-edit";
import NewEvent from "@/pages/event-new";
import Events from "@/pages/events";
import NewFolder from "@/pages/folder-new";
import Inventory from "@/pages/inventory";
import EditItem from "@/pages/item-edit";
import NewEquipment from "@/pages/item-new";
import Login from "@/pages/login";
import EditMember from "@/pages/member-edit";
import NewMember from "@/pages/member-new";
import NewOldEvent from "@/pages/old-event-new";
import Overview from "@/pages/overview";
import Team from "@/pages/team";
import Work from "@/pages/work";
import "./style.css";

/** Every page and its address. Pages inside Layout need a login. */
const router = createBrowserRouter([
  {
    errorElement: <p role="alert" className="p-8 text-base">Something went wrong. Reload the page.</p>,
    children: [
      { path: "/login", element: <Login /> },
      {
        element: <Layout />,
        children: [
          { path: "/", element: <Overview /> },
          { path: "/events", element: <Events /> },
          { path: "/events/:id", element: <OneEvent /> },
          { path: "/work", element: <Work /> },
          { path: "/cards", element: <Cards /> },
          { path: "/emails", element: <Emails /> },
          { path: "/inventory", element: <Inventory /> },
          { path: "/team", element: <Team /> },
          { element: <Forms forMembers />, children: [{ path: "/cards/note", element: <NoteCard /> }] },
          {
            element: <Forms />,
            children: [
              { path: "/events/new", element: <NewEvent /> },
              { path: "/events/:id/edit", element: <EditEvent /> },
              { path: "/work/new", element: <NewFolder /> },
              { path: "/cards/old-event", element: <NewOldEvent /> },
              { path: "/inventory/new", element: <NewEquipment /> },
              { path: "/inventory/:id/edit", element: <EditItem /> },
              { path: "/team/new", element: <NewMember /> },
              { path: "/team/:id/edit", element: <EditMember /> },
            ],
          },
        ],
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
