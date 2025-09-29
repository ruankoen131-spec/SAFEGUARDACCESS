import { render, screen, waitFor } from "@testing-library/react";
import Home from "@/app/page";
import { useAuth } from "@/components/auth-provider";
import { useRouter } from "next/navigation";

// Mock useAuth + router
jest.mock("@/components/auth-provider", () => ({
  useAuth: jest.fn(),
}));
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

describe("Home redirect logic", () => {
  const mockReplace = jest.fn();

  beforeEach(() => {
    (useRouter as jest.Mock).mockReturnValue({ replace: mockReplace });
    mockReplace.mockClear(); // Clear mock calls before each test
  });

  it("redirects to /login when user is null", async () => {
    (useAuth as jest.Mock).mockReturnValue({ user: null, loading: false });
    render(<Home />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
  });

  it("redirects to /dashboard when user exists", async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { uid: "123" },
      loading: false,
    });
    render(<Home />);
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/dashboard")
    );
  });

  it("shows loader when still loading", () => {
    (useAuth as jest.Mock).mockReturnValue({ user: null, loading: true });
    render(<Home />);
    // Check for the presence of the skeleton elements
    expect(screen.getByTestId("loading-skeleton")).toBeInTheDocument();
  });
});
