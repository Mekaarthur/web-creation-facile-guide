import { usePublicCopy } from "@/hooks/usePublicCopy";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle, ShoppingCart, Home, HelpCircle } from "lucide-react";

const PaymentCanceled = () => {
  const { copy } = usePublicCopy();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] p-4 dark:bg-background">
      <Helmet>
        <title>{copy('Paiement interrompu | Bikawô','Payment interrupted | Bikawô')}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Card className="w-full max-w-lg rounded-2xl border border-border shadow-sm">
        <CardContent className="p-5 text-center sm:p-8">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary"><XCircle className="h-8 w-8" aria-hidden="true"/></div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">Bikawô · {copy("Réservation","Booking")}</p>
          <h1 className="text-2xl font-bold mb-2">{copy('Parcours de paiement interrompu','Payment interrupted')}</h1>
          <p className="text-muted-foreground mb-6">
            {copy("Vous êtes revenu du parcours de paiement sans confirmation sur cette page. Vous pouvez consulter votre panier s’il est encore disponible.","You returned from the payment flow without confirmation on this page. You can review your cart if it is still available.")}
          </p>

          <p className="mb-5 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">{copy("Si un règlement apparaît sur votre compte, vérifiez son état auprès de Bikawô avant de recommencer.","If you see a payment on your account, check its status with Bikawô before trying again.")}</p>
          <div className="space-y-3">
            <Button 
              onClick={() => navigate("/panier")}
              className="w-full min-h-12 rounded-xl"
              size="lg"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              {copy("Retour au panier","Return to cart")}
            </Button>

            <Button 
              onClick={() => navigate("/")}
              variant="outline"
              className="w-full min-h-12 rounded-xl"
              size="lg"
            >
              <Home className="w-4 h-4 mr-2" />
              {copy("Retour à l'accueil","Return home")}
            </Button>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-[#FAF7F2] p-4 text-sm text-left dark:bg-muted/30">
            <p className="font-medium mb-2">{copy("Besoin d’aide ?",'Need help?')}</p>
            <p className="text-muted-foreground">
              {copy("Si vous rencontrez des difficultés, contactez-nous au","If you need help, call")}{" "}
              <a href="tel:+33609085390" className="text-primary hover:underline">
                06 09 08 53 90
              </a>
              {" "}{copy("ou par email à","or email")}{" "}
              <a href="mailto:support@bikawo.com" className="text-primary hover:underline">
                support@bikawo.com
              </a>
            </p>
            <Button variant="outline" onClick={()=>navigate("/contact")} className="mt-3 w-full min-h-11 rounded-xl"><HelpCircle className="mr-2 h-4 w-4" aria-hidden="true"/>{copy("Contacter Bikawô","Contact Bikawô")}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PaymentCanceled;
