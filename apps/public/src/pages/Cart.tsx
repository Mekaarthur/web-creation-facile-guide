import { usePublicCopy } from "@/hooks/usePublicCopy";
import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BikawoCart from "@/components/BikawoCart";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const CartPage = () => {
  const {copy}=usePublicCopy();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>{copy("Panier | Bikawô","Cart | Bikawô")}</title>
        <meta name="description" content={copy("Votre panier de réservation Bikawô","Your Bikawô booking cart")} />
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <Navbar />
      
      <main data-clarity-mask="true" className="flex-1 min-h-screen bg-[#FAF7F2] px-4 pb-12 pt-24 dark:bg-background sm:px-6 lg:pt-28">
        <div className="mx-auto max-w-6xl">
          <div className="mb-4">
            <Button
              variant="ghost"
              onClick={() => navigate('/services')}
              className="min-h-11 rounded-xl text-primary hover:bg-primary/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {copy("Revenir aux services","Back to services")}
            </Button>
          </div>
          <BikawoCart isOpen={true} />
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default CartPage;
